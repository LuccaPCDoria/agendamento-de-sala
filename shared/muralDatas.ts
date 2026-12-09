import { formatInTimeZone } from 'date-fns-tz';
import { FUSO } from './constantes';

export const JANELA_MURAL_DIAS = 7;
export const MAX_SEMANAS_MURAL = 12;
export const ERRO_SEMANA_MURAL = `Informe uma semana de 0 a ${MAX_SEMANAS_MURAL}.`;

export function parseSemanaMural(valor: unknown): number | null {
  if (valor === undefined) return 0;
  if (typeof valor !== 'string' || !/^(0|[1-9]\d*)$/.test(valor)) return null;
  const semana = Number(valor);
  return semana <= MAX_SEMANAS_MURAL ? semana : null;
}

export function dataMural(instante: Date): string {
  return formatInTimeZone(instante, FUSO, 'yyyy-MM-dd');
}

export function deslocarDiaMural(data: string, dias: number): string {
  const dia = new Date(`${data}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

export function inicioSemanaMural(agora: Date, semana: number): string {
  return deslocarDiaMural(dataMural(agora), semana * JANELA_MURAL_DIAS);
}
