import type { AulaMuralDTO, Perfil } from '../../shared/tipos';
import type { Executor } from '../lib/db';

type AulaMural = Omit<AulaMuralDTO, 'inicio' | 'fim'> & { inicio: Date; fim: Date };

export interface RepoMural {
  listar(inicio: Date, fim: Date, perfil?: Perfil): Promise<AulaMural[]>;
}

export function criarRepoMural(db: Executor): RepoMural {
  return {
    async listar(inicio, fim, perfil) {
      return db<AulaMural[]>`
        select a.id, a.curso, a.periodo, a.turno, a.disciplina, a.turma, a.bloco,
               a.alunos_previstos, p.nome as professor, s.nome as sala, r.inicio, r.fim
        from mural_aulas a
        join reservas r on r.id = a.reserva_id
        join salas s on s.id = r.sala_id and s.ativa
        join perfis p on p.id = r.usuario_id and p.ativo
        where a.status = 'publicada' and r.status = 'aprovada' and r.inicio >= ${inicio} and r.inicio < ${fim}
          ${perfil?.papel === 'usuario' ? db`and r.usuario_id = ${perfil.id}` : db``}
          ${perfil?.papel === 'aluno' ? db`and exists (
            select 1 from mural_turma_alunos m where m.email = ${perfil.email.trim().toLowerCase()}
              and m.curso = lower(btrim(normalize(a.curso))) and m.periodo = a.periodo
              and m.turno = a.turno and m.turma = lower(btrim(normalize(a.turma)))
          )` : db``}
        order by r.inicio, a.id`;
    },
  };
}
