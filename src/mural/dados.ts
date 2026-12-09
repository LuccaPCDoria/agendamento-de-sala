import { formatInTimeZone } from 'date-fns-tz';
import { ptBR } from 'date-fns/locale';
import { FUSO } from '../../shared/constantes';
import { dataMural, deslocarDiaMural } from '../../shared/muralDatas';
import type { AulaMuralDTO, MuralDTO } from '../../shared/tipos';
import { normalizar } from '../filtros/filtrar';

export const TURNOS = {
  manha: 'Manhã',
  tarde: 'Tarde',
  noite: 'Noite',
} satisfies Record<AulaMuralDTO['turno'], string>;

export const DIAS = [
  'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo',
];

export type DiaProfessor = 'hoje' | 'amanha' | 'semana' | number;

export interface FiltrosAluno {
  busca: string;
  curso: string;
  periodo: string;
  turno: string;
}

export const FILTROS_ALUNO_VAZIOS: FiltrosAluno = { busca: '', curso: '', periodo: '', turno: '' };

export function formatarCampus(data: Date | string, formato: string): string {
  return formatInTimeZone(data, FUSO, formato, { locale: ptBR });
}

export function dataCampus(data: Date | string): string {
  return dataMural(new Date(data));
}

export function deslocarDia(dia: string, dias: number): Date {
  // O meio-dia UTC representa o mesmo dia civil no fuso do campus.
  return new Date(`${deslocarDiaMural(dia, dias)}T12:00:00Z`);
}

export function dataDoProfessor(inicio: Date, escolha: DiaProfessor): Date | null {
  if (escolha === 'semana') return null;
  const data = dataCampus(inicio);
  if (escolha === 'hoje') return inicio;
  if (escolha === 'amanha') return deslocarDia(data, 1);
  const diaDaSemana = Number(formatarCampus(inicio, 'i'));
  return deslocarDia(data, (escolha + DIAS.length - diaDaSemana) % DIAS.length);
}

export function filtrarAulasAluno(aulas: AulaMuralDTO[], filtros: FiltrosAluno): AulaMuralDTO[] {
  const busca = normalizar(filtros.busca);
  return aulas.filter((aula) =>
    (!filtros.curso || aula.curso === filtros.curso)
    && (!filtros.periodo || String(aula.periodo) === filtros.periodo)
    && (!filtros.turno || aula.turno === filtros.turno)
    && (!busca || [aula.disciplina, aula.professor].some((campo) => normalizar(campo).includes(busca))),
  );
}

export function filtrarAulasProfessor(aulas: AulaMuralDTO[], dia: string | null, busca: string): AulaMuralDTO[] {
  const nome = normalizar(busca);
  return aulas.filter((aula) => (!dia || dataCampus(aula.inicio) === dia) && normalizar(aula.professor).includes(nome));
}

export function ordenarAulas(aulas: AulaMuralDTO[]): AulaMuralDTO[] {
  return [...aulas].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio)
    || a.disciplina.localeCompare(b.disciplina, 'pt-BR'));
}

export function agruparAulas(aulas: AulaMuralDTO[]): AulaMuralDTO[][] {
  const turmas = new Map<string, AulaMuralDTO[]>();
  for (const aula of ordenarAulas(aulas)) {
    const chave = JSON.stringify([aula.curso, aula.periodo, aula.turno]);
    const grupo = turmas.get(chave);
    if (grupo) grupo.push(aula);
    else turmas.set(chave, [aula]);
  }
  const turnos = Object.keys(TURNOS);
  return Array.from(turmas.values()).sort(([a], [b]) =>
    a.curso.localeCompare(b.curso, 'pt-BR') || a.periodo - b.periodo
    || turnos.indexOf(a.turno) - turnos.indexOf(b.turno),
  );
}

export function agruparAulasPorDia(aulas: AulaMuralDTO[]) {
  const grupos = new Map<string, AulaMuralDTO[]>();
  for (const aula of ordenarAulas(aulas)) {
    const data = dataCampus(aula.inicio);
    const grupo = grupos.get(data);
    if (grupo) grupo.push(aula);
    else grupos.set(data, [aula]);
  }
  return grupos;
}

export async function buscarMural(signal: AbortSignal, semana: number): Promise<MuralDTO> {
  const caminho = semana === 0 ? '/api/mural' : `/api/mural?semana=${semana}`;
  const resposta = await fetch(caminho, {
    signal,
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (!resposta.ok) throw new Error('Não foi possível consultar as aulas.');
  const mural: MuralDTO = await resposta.json();
  if (!Array.isArray(mural?.aulas)) throw new Error('A resposta do mural é inválida.');
  return mural;
}
