import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import { criarApp } from '../app';
import type { AuthAdmin, DependenciasApp } from '../dependencias';
import { criarRepos, criarSql, criarTransacao } from '../lib/db';
import { conflito, invalido, naoEncontrado } from '../lib/erros';
import { notificadorNulo } from '../lib/notificador';
import { tratarErros } from '../middlewares/tratarErros';

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function extrairToken(autorizacao: string | undefined) {
  return /^Bearer\s+([A-Za-z0-9_-]{43})$/i.exec(autorizacao ?? '')?.[1];
}

function senhaCabeNoHash(senha: string) {
  return Buffer.byteLength(senha, 'utf8') <= 72 && !senha.includes('\0');
}

function validarSenha(senha: string) {
  if (!senhaCabeNoHash(senha)) throw invalido('A senha deve ter no máximo 72 bytes e não conter caracteres nulos.');
}

function erroConta(erro: unknown): never {
  if ((erro as { constraint_name?: string } | null)?.constraint_name === 'usuarios_locais_email_unico') {
    throw conflito('Já existe um usuário com este e-mail.');
  }
  throw erro;
}

function criarAdminLocal(sql: ReturnType<typeof criarSql>): AuthAdmin {
  return {
    async criarUsuario(email, senha) {
      validarSenha(senha);
      try {
        const [usuario] = await sql<{ id: string }[]>`
          insert into auth.users (email, encrypted_password, email_confirmed_at)
          values (${email}, extensions.crypt(${senha}, extensions.gen_salt('bf', 10)), now())
          returning id`;
        return usuario.id;
      } catch (erro) {
        erroConta(erro);
      }
    },
    async atualizarUsuario(id, dados) {
      const senha = dados.senha ?? null;
      if (senha !== null) validarSenha(senha);
      try {
        const [usuario] = await sql<{ id: string }[]>`
          with alterado as (
            update auth.users
            set email = coalesce(${dados.email ?? null}, email),
                encrypted_password = case when ${senha}::text is null then encrypted_password
                  else extensions.crypt(${senha}, extensions.gen_salt('bf', 10)) end,
                updated_at = now()
            where id = ${id} returning id
          ), revogacao as (
            delete from auth.sessoes_locais s using alterado
            where s.usuario_id = alterado.id and ${senha !== null}
          )
          select id from alterado`;
        if (!usuario) throw naoEncontrado('Usuário não encontrado.');
      } catch (erro) {
        erroConta(erro);
      }
    },
    async excluirUsuario(id) {
      await sql`delete from auth.users where id = ${id}`;
    },
    async definirBloqueio(id, bloqueado) {
      const [usuario] = await sql<{ id: string }[]>`
        with alterado as (
          update auth.users
          set banned_until = case when ${bloqueado}::boolean then 'infinity'::timestamptz else null end,
              updated_at = now()
          where id = ${id} returning id
        ), revogacao as (
          delete from auth.sessoes_locais s using alterado
          where s.usuario_id = alterado.id and ${bloqueado}
        )
        select id from alterado`;
      if (!usuario) throw naoEncontrado('Usuário não encontrado.');
    },
  };
}

export function criarBackendLocal(databaseUrl: string) {
  const endereco = new URL(databaseUrl);
  if (!['postgres:', 'postgresql:'].includes(endereco.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(endereco.hostname) ||
      endereco.search) {
    throw new Error('O modo banco-local exige uma URL simples do PostgreSQL em loopback.');
  }

  const sql = criarSql(databaseUrl);
  // O serviço de usuários chama o Auth enquanto mantém uma conexão de dados reservada.
  const sqlAuth = criarSql(databaseUrl);
  const deps: DependenciasApp = {
    repos: criarRepos(sql),
    transacao: criarTransacao(sql),
    authAdmin: criarAdminLocal(sqlAuth),
    async verificarToken(token) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
      const [usuario] = await sqlAuth<{ id: string; email: string }[]>`
        select u.id, u.email from auth.sessoes_locais s
        join auth.users u on u.id = s.usuario_id
        where s.token_hash = ${hashToken(token)} and s.expira_em > now()
          and (u.banned_until is null or u.banned_until <= now())`;
      return usuario ?? null;
    },
    agora: () => new Date(),
    notificar: notificadorNulo,
    async enviarAvisoMural(_aula, emails) {
      return { situacao: 'simulado', destinatarios: emails.length, aceitos: 0, recusados: 0 };
    },
  };

  const app = express();
  app.use('/api/local', express.json({ limit: '8kb' }));
  app.post('/api/local/login', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    try {
      const { email, senha } = req.body ?? {};
      const rejeitar = () => res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
      if (typeof email !== 'string' || email.length > 254 || typeof senha !== 'string' || !senhaCabeNoHash(senha)) {
        rejeitar();
        return;
      }
      const token = randomBytes(32).toString('base64url');
      const [sessao] = await sqlAuth<{ usuarioId: string }[]>`
        with elegivel as (
          select u.id from auth.users u join perfis p on p.id = u.id and p.ativo
          where lower(u.email) = ${email.trim().toLowerCase()}
            and (u.banned_until is null or u.banned_until <= now())
            and u.encrypted_password = extensions.crypt(${senha}, u.encrypted_password)
          for update of u
        ), limpeza as (
          delete from auth.sessoes_locais where expira_em <= now()
        )
        insert into auth.sessoes_locais (token_hash, usuario_id)
        select ${hashToken(token)}, elegivel.id from elegivel
        returning usuario_id`;
      if (!sessao) {
        rejeitar();
        return;
      }
      res.json({ access_token: token });
    } catch (erro) {
      next(erro);
    }
  });
  app.post('/api/local/logout', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    try {
      const token = extrairToken(req.get('authorization'));
      if (token) await sqlAuth`delete from auth.sessoes_locais where token_hash = ${hashToken(token)}`;
      res.status(204).end();
    } catch (erro) {
      next(erro);
    }
  });
  app.use(criarApp(deps));
  app.use(tratarErros);
  return {
    app,
    fechar: () => Promise.all([sql.end(), sqlAuth.end()]),
  };
}
