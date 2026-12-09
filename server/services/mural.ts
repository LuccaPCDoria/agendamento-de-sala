import { fromZonedTime } from 'date-fns-tz';
import { FUSO } from '../../shared/constantes';
import { deslocarDiaMural, inicioSemanaMural, JANELA_MURAL_DIAS } from '../../shared/muralDatas';
import type { MuralDTO, Perfil } from '../../shared/tipos';
import type { DependenciasApp } from '../dependencias';

export async function listarMural(deps: DependenciasApp, semana: number, perfil?: Perfil): Promise<MuralDTO> {
  const inicio = inicioSemanaMural(deps.agora(), semana);
  const limite = deslocarDiaMural(inicio, JANELA_MURAL_DIAS);
  const aulas = await deps.repos.mural.listar(
    fromZonedTime(`${inicio}T00:00:00`, FUSO),
    fromZonedTime(`${limite}T00:00:00`, FUSO),
    perfil,
  );

  return {
    demonstracao: false,
    aulas: aulas.map((aula) => ({
      id: aula.id,
      curso: aula.curso,
      periodo: aula.periodo,
      turno: aula.turno,
      disciplina: aula.disciplina,
      turma: aula.turma,
      professor: aula.professor,
      sala: aula.sala,
      bloco: aula.bloco,
      inicio: aula.inicio.toISOString(),
      fim: aula.fim.toISOString(),
      alunosPrevistos: aula.alunosPrevistos,
    })),
  };
}
