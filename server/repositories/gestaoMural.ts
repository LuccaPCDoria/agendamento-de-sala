import type {
  AulaMuralAdminDTO, AvisoCancelamentoMural, ChaveTurmaMural, DadosEditarAulaMural, DadosNovaAulaMural, ReservaMuralDisponivelDTO,
} from '../../shared/gestaoMural';
import type { Executor } from '../lib/db';
import { conflito } from '../lib/erros';

export type AulaMuralAdmin = Omit<AulaMuralAdminDTO, 'inicio' | 'fim'> & { inicio: Date; fim: Date };
export type ReservaMuralDisponivel = Omit<ReservaMuralDisponivelDTO, 'inicio' | 'fim'> & { inicio: Date; fim: Date };

export interface RepoGestaoMural {
  listarAulas(): Promise<AulaMuralAdmin[]>;
  listarReservasDisponiveis(agora: Date): Promise<ReservaMuralDisponivel[]>;
  buscarAula(id: string, bloquear?: boolean): Promise<AulaMuralAdmin | null>;
  criarAula(dados: DadosNovaAulaMural): Promise<string | null>;
  editarAula(id: string, dados: DadosEditarAulaMural): Promise<void>;
  excluirAula(id: string): Promise<void>;
  listarAlunos(chave: ChaveTurmaMural): Promise<string[]>;
  salvarAlunos(chave: ChaveTurmaMural, emails: string[]): Promise<void>;
  marcarCancelada(id: string, motivo: string | null, aviso: AvisoCancelamentoMural): Promise<void>;
  registrarResultadoAviso(id: string, aviso: AvisoCancelamentoMural): Promise<void>;
}

export function chaveTurmaMural(chave: ChaveTurmaMural) {
  return {
    curso: chave.curso.trim().normalize('NFC').toLowerCase(),
    periodo: chave.periodo,
    turno: chave.turno,
    turma: chave.turma.trim().normalize('NFC').toLowerCase(),
  };
}

export function criarRepoGestaoMural(db: Executor): RepoGestaoMural {
  const leituraAulas = () => db`
    select a.id, a.reserva_id, a.curso, a.periodo, a.turno, a.disciplina, a.turma, a.bloco,
           a.alunos_previstos, a.status, a.motivo_cancelamento,
           case
             when a.aviso->>'situacao' = 'em_envio' and a.aviso_iniciado_em < now() - interval '2 minutes'
               then jsonb_set(a.aviso, '{situacao}', '"inconclusivo"')
             else a.aviso
           end as aviso,
           p.nome as professor, s.nome as sala, r.inicio, r.fim
    from mural_aulas a
    join reservas r on r.id = a.reserva_id
    join perfis p on p.id = r.usuario_id
    join salas s on s.id = r.sala_id`;
  return {
    async listarAulas() {
      return db<AulaMuralAdmin[]>`${leituraAulas()} order by r.inicio desc, a.id`;
    },
    async listarReservasDisponiveis(agora) {
      return db<ReservaMuralDisponivel[]>`
        select r.id, s.nome as sala, p.nome as professor, r.inicio, r.fim, r.finalidade
        from reservas r
        join salas s on s.id = r.sala_id and s.ativa
        join perfis p on p.id = r.usuario_id and p.ativo
        where r.status = 'aprovada' and r.fim > ${agora}
          and not exists (select 1 from mural_aulas a where a.reserva_id = r.id)
        order by r.inicio, r.id`;
    },
    async buscarAula(id, bloquear = false) {
      const [aula] = await db<AulaMuralAdmin[]>`
        ${leituraAulas()} where a.id = ${id} ${bloquear ? db`for update of a` : db``}`;
      return aula ?? null;
    },
    async criarAula(dados) {
      const [resultado] = await db<{ id: string }[]>`
        insert into mural_aulas (reserva_id, curso, periodo, turno, disciplina, turma, bloco, alunos_previstos)
        select r.id, ${dados.curso}, ${dados.periodo}, ${dados.turno}, ${dados.disciplina}, ${dados.turma},
               ${dados.bloco}, ${dados.alunosPrevistos}
        from reservas r
        join salas s on s.id = r.sala_id and s.ativa
        join perfis p on p.id = r.usuario_id and p.ativo
        where r.id = ${dados.reservaId} and r.status = 'aprovada' and r.fim > now()
        on conflict (reserva_id) do nothing returning id`;
      return resultado?.id ?? null;
    },
    async editarAula(id, dados) {
      const [resultado] = await db<{ id: string }[]>`
        update mural_aulas a
        set curso = ${dados.curso}, periodo = ${dados.periodo}, turno = ${dados.turno}, disciplina = ${dados.disciplina},
            turma = ${dados.turma}, bloco = ${dados.bloco}, alunos_previstos = ${dados.alunosPrevistos}, status = ${dados.status}
        where a.id = ${id}
          and (${dados.status} <> 'publicada' or exists (
            select 1 from reservas r
            join salas s on s.id = r.sala_id and s.ativa
            join perfis p on p.id = r.usuario_id and p.ativo
            where r.id = a.reserva_id and r.status = 'aprovada'
          ))
        returning a.id`;
      if (!resultado) throw conflito('A aula só pode ser publicada com uma reserva aprovada, uma sala ativa e um professor ativo.');
    },
    async excluirAula(id) {
      await db`delete from mural_aulas where id = ${id}`;
    },
    async listarAlunos(chave) {
      const { curso, periodo, turno, turma } = chaveTurmaMural(chave);
      const alunos = await db<{ email: string }[]>`
        select email from mural_turma_alunos
        where curso = ${curso} and periodo = ${periodo} and turno = ${turno} and turma = ${turma}
        order by email`;
      return alunos.map((aluno) => aluno.email);
    },
    async salvarAlunos(chave, emails) {
      const { curso, periodo, turno, turma } = chaveTurmaMural(chave);
      const chaveLock = JSON.stringify([curso, periodo, turno, turma]);
      await db`select pg_advisory_xact_lock(hashtextextended(${chaveLock}, 0))`;
      await db`
        delete from mural_turma_alunos
        where curso = ${curso} and periodo = ${periodo} and turno = ${turno} and turma = ${turma}`;
      if (emails.length === 0) return;
      await db`
        insert into mural_turma_alunos (curso, periodo, turno, turma, email)
        select ${curso}, ${periodo}, ${turno}, ${turma}, email
        from unnest(${db.array(emails)}::text[]) as lista(email)`;
    },
    async marcarCancelada(id, motivo, aviso) {
      await db`
        update mural_aulas set status = 'cancelada', motivo_cancelamento = ${motivo},
          aviso = ${db.json({ ...aviso })}, aviso_iniciado_em = now()
        where id = ${id}`;
    },
    async registrarResultadoAviso(id, aviso) {
      await db`
        update mural_aulas set aviso = ${db.json({ ...aviso })}
        where id = ${id} and status = 'cancelada' and aviso->>'situacao' = 'em_envio'`;
    },
  };
}
