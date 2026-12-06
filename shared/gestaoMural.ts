import { z } from 'zod';
import type { AulaMuralDTO } from './tipos';

const campo = (nome: string, limite: number) => z.string().trim().min(1, `Informe ${nome}.`).max(limite);
const identidadeTurma = {
  curso: campo('o curso', 120),
  periodo: z.number().int().min(1).max(32767),
  turno: z.enum(['manha', 'tarde', 'noite']),
  turma: campo('a turma', 80),
};
const metadadosAula = {
  ...identidadeTurma,
  disciplina: campo('a disciplina', 120),
  bloco: campo('o bloco', 80),
  alunosPrevistos: z.number().int().min(0).max(2_147_483_647).nullable(),
};

export const STATUS_EDITAVEIS_AULA_MURAL = ['publicada', 'inativa', 'desatualizada'] as const;
export const MAX_ALUNOS_TURMA_MURAL = 300;
export const esquemaNovaAulaMural = z.object({ reservaId: z.string().uuid(), ...metadadosAula });
export const esquemaEditarAulaMural = z.object({ ...metadadosAula, status: z.enum(STATUS_EDITAVEIS_AULA_MURAL) });
export const esquemaAlunosTurmaMural = z.object({
  emails: z.array(z.string().trim().toLowerCase().max(254).email('Informe apenas e-mails válidos.'))
    .max(MAX_ALUNOS_TURMA_MURAL, `Informe até ${MAX_ALUNOS_TURMA_MURAL} endereços por turma.`)
    .transform((lista) => [...new Set(lista)]),
});
export const esquemaCancelarAulaMural = z.object({ motivo: z.string().trim().max(500).optional() });

export type DadosNovaAulaMural = z.infer<typeof esquemaNovaAulaMural>;
export type DadosEditarAulaMural = z.infer<typeof esquemaEditarAulaMural>;
export type ChaveTurmaMural = Pick<DadosNovaAulaMural, keyof typeof identidadeTurma>;
export type StatusAulaMural = DadosEditarAulaMural['status'] | 'cancelada';

export interface AvisoCancelamentoMural {
  situacao: 'enviado' | 'parcial' | 'falhou' | 'sem_destinatarios' | 'nao_configurado' | 'em_envio' | 'simulado' | 'inconclusivo';
  destinatarios: number;
  aceitos: number;
  recusados: number;
}

export interface AulaMuralAdminDTO extends AulaMuralDTO {
  reservaId: string;
  status: StatusAulaMural;
  motivoCancelamento: string | null;
  aviso: AvisoCancelamentoMural | null;
}

export interface ReservaMuralDisponivelDTO {
  id: string;
  sala: string;
  professor: string;
  inicio: string;
  fim: string;
  finalidade: string;
}

export interface GestaoMuralDTO {
  aulas: AulaMuralAdminDTO[];
  reservas: ReservaMuralDisponivelDTO[];
}
