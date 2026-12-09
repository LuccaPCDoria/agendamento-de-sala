import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url));
const local = join(raiz, '.local');
const dados = join(local, 'postgres');
const senhaArquivo = join(local, 'senha-postgres');
const host = '127.0.0.1';
const portaBanco = '55434';
const portaVite = '5176';
const usuario = 'agenda_local';
const viteCli = join(raiz, 'node_modules', 'vite', 'bin', 'vite.js');

function executar(programa, argumentos, opcoes = {}) {
  const resultado = spawnSync(programa, argumentos, { cwd: raiz, stdio: 'inherit', ...opcoes });
  if (resultado.error?.code === 'ENOENT') {
    throw new Error(`Comando ${programa} indisponível. Instale o PostgreSQL e adicione os binários ao PATH.`);
  }
  if (resultado.error) throw resultado.error;
  if (resultado.status !== 0) throw new Error(`O comando ${programa} falhou.`);
}

function obterSenha() {
  try {
    writeFileSync(senhaArquivo, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 });
  } catch (erro) {
    if (erro.code !== 'EEXIST') throw erro;
  }
  return readFileSync(senhaArquivo, 'utf8').trim();
}

function cargaBanco() {
  const mig = join(raiz, 'supabase', 'migrations');
  const arquivos = readdirSync(mig).filter((nome) => /^\d+_[a-z0-9_-]+\.sql$/i.test(nome)).sort();
  const passos = [
    ['auth_local', join(raiz, 'supabase', 'local', 'contas.sql')],
    ...arquivos.map((nome) => [nome, join(mig, nome)]),
    ['dados_demo_local', join(raiz, 'supabase', 'dados-demo.sql')],
    ['mural_demo_local', join(raiz, 'supabase', 'mural-demo.sql')],
    ['mural_perfis_local', join(raiz, 'supabase', 'local', 'mural-perfis.sql')],
    ['mural_aulas_seguinte', join(raiz, 'supabase', 'local', 'mural-proximas.sql')],
  ];
  const sql = [
    'select pg_advisory_lock(771350432);',
    'create schema if not exists agenda_local;',
    'create table if not exists agenda_local.migracoes (nome text primary key);',
    ...passos.map(([nome, arquivo]) => [
      `select not exists (select 1 from agenda_local.migracoes where nome = '${nome}') as pendente \\gset`,
      '\\if :pendente',
      'begin;',
      `\\echo Aplicando ${nome}`,
      readFileSync(arquivo, 'utf8'),
      `insert into agenda_local.migracoes (nome) values ('${nome}');`,
      'commit;',
      '\\endif',
    ].join('\n')),
    'select pg_advisory_unlock(771350432);',
  ].join('\n');
  return sql;
}

async function executarVite(env) {
  const vite = spawn(process.execPath, [viteCli, '--mode', 'banco-local', '--host', host, '--port', portaVite, '--strictPort'], {
    cwd: raiz, env, stdio: 'inherit',
  });
  const aoInterromper = () => vite.kill('SIGINT');
  const aoTerminar = () => vite.kill('SIGTERM');
  process.once('SIGINT', aoInterromper);
  process.once('SIGTERM', aoTerminar);
  try {
    await new Promise((resolve, reject) => {
      vite.once('error', reject);
      vite.once('exit', (codigo) => codigo ? reject(new Error('O servidor web local foi encerrado com erro.')) : resolve());
    });
  } finally {
    process.removeListener('SIGINT', aoInterromper);
    process.removeListener('SIGTERM', aoTerminar);
  }
}

let iniciouBanco = false;
try {
  if (!existsSync(viteCli)) throw new Error('Instale as dependências com npm ci.');
  const sql = cargaBanco();
  mkdirSync(local, { recursive: true, mode: 0o700 });
  const senha = obterSenha();

  if (!existsSync(join(dados, 'PG_VERSION'))) {
    executar('initdb', [
      '-D', dados, '-U', usuario, '--encoding=UTF8', '--no-locale',
      '--auth=scram-sha-256', `--pwfile=${senhaArquivo}`,
    ]);
  }

  const status = spawnSync('pg_ctl', ['-D', dados, 'status'], { stdio: 'ignore' });
  if (status.error?.code === 'ENOENT') {
    throw new Error('Comando pg_ctl indisponível. Instale o PostgreSQL e adicione os binários ao PATH.');
  }
  if (status.error) throw status.error;
  if (status.status !== 0) {
    executar('pg_ctl', [
      '-D', dados, '-l', join(local, 'postgres.log'),
      '-o', `-h ${host} -p ${portaBanco} -c unix_socket_directories=''`, '-w', 'start',
    ]);
    iniciouBanco = true;
  }

  executar('psql', ['-X', '-q', '-w', '-h', host, '-p', portaBanco, '-U', usuario, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-f', '-'], {
    input: sql, env: { ...process.env, PGPASSWORD: senha }, stdio: ['pipe', 'inherit', 'inherit'],
  });

  const endereco = `postgresql://${usuario}:${encodeURIComponent(senha)}@${host}:${portaBanco}/postgres`;
  console.log(`Banco persistente em .local/postgres. Acesse http://${host}:${portaVite}/login.`);
  await executarVite({ ...process.env, DATABASE_URL_LOCAL: endereco });
} catch (erro) {
  console.error(`Desenvolvimento local: ${erro.message}`);
  process.exitCode = 1;
} finally {
  if (iniciouBanco) {
    try {
      executar('pg_ctl', ['-D', dados, '-m', 'fast', '-w', 'stop']);
    } catch (erro) {
      console.error(`Não foi possível encerrar o PostgreSQL local: ${erro.message}`);
      process.exitCode = 1;
    }
  }
}
