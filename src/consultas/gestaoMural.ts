import { useQuery } from '@tanstack/react-query';
import type { AulaMuralAdminDTO, ReservaMuralDisponivelDTO } from '../../shared/gestaoMural';
import { api } from '../lib/api';

const GESTAO = '/mural/gestao';

interface GestaoMural {
  aulas: AulaMuralAdminDTO[];
  reservas: ReservaMuralDisponivelDTO[];
}

export type DadosAulaMural = Pick<AulaMuralAdminDTO, 'disciplina' | 'curso' | 'periodo' | 'turno' | 'turma' | 'bloco' | 'alunosPrevistos'>;
export type StatusEditavelMural = Exclude<AulaMuralAdminDTO['status'], 'cancelada'>;

export function useGestaoMural() {
  return useQuery({ queryKey: ['gestao-mural'], queryFn: () => api<GestaoMural>(GESTAO) });
}

export function useAlunosMural(id: string) {
  return useQuery({
    queryKey: ['alunos-mural', id],
    queryFn: () => api<{ emails: string[] }>(`${GESTAO}/aulas/${id}/alunos`),
  });
}

export function publicarAula(dados: DadosAulaMural & { reservaId: string }) {
  return api<AulaMuralAdminDTO>(`${GESTAO}/aulas`, { metodo: 'POST', corpo: dados });
}

export function editarAula(id: string, dados: DadosAulaMural & { status: StatusEditavelMural }) {
  return api<AulaMuralAdminDTO>(`${GESTAO}/aulas/${id}`, { metodo: 'PATCH', corpo: dados });
}

export function salvarAlunos(id: string, emails: string[]) {
  return api<{ emails: string[] }>(`${GESTAO}/aulas/${id}/alunos`, { metodo: 'PATCH', corpo: { emails } });
}

export function cancelarAula(id: string, motivo: string) {
  return api<AulaMuralAdminDTO>(`${GESTAO}/aulas/${id}/cancelar`, {
    metodo: 'POST', corpo: motivo ? { motivo } : {},
  });
}

export function excluirAula(id: string) {
  return api<null>(`${GESTAO}/aulas/${id}`, { metodo: 'DELETE' });
}
