import { fromZonedTime } from 'date-fns-tz';
import { FUSO } from './constantes';
import { deslocarDiaMural, inicioSemanaMural, JANELA_MURAL_DIAS } from './muralDatas';
import type { AulaMuralDTO, MuralDTO } from './tipos';

const horarios = {
  materiais: {
    curso: 'Engenharia Civil', periodo: 4, turno: 'manha', turma: 'EC-4A',
    disciplina: 'Materiais de Construção', professor: 'Fernanda Costa', sala: 'Laboratório 2', bloco: 'Bloco B',
    inicio: '08:00', fim: '09:40', alunosPrevistos: 24,
  },
  logica: {
    curso: 'Sistemas de Informação', periodo: 1, turno: 'manha', turma: 'SI-1A',
    disciplina: 'Lógica de Programação', professor: 'André Ribeiro', sala: 'Laboratório 1', bloco: 'Bloco C',
    inicio: '09:50', fim: '11:30', alunosPrevistos: 32,
  },
  interfaces: {
    curso: 'Design Digital', periodo: 3, turno: 'tarde', turma: 'DD-3A',
    disciplina: 'Design de Interfaces', professor: 'Mariana Oliveira', sala: 'Estúdio 1', bloco: 'Bloco A',
    inicio: '13:30', fim: '15:10', alunosPrevistos: 26,
  },
  topografia: {
    curso: 'Engenharia Civil', periodo: 4, turno: 'tarde', turma: 'EC-4B',
    disciplina: 'Topografia', professor: 'Fernanda Costa', sala: 'Sala 103', bloco: 'Bloco B',
    inicio: '15:20', fim: '17:00', alunosPrevistos: null,
  },
  banco: {
    curso: 'Sistemas de Informação', periodo: 2, turno: 'noite', turma: 'SI-2B',
    disciplina: 'Banco de Dados', professor: 'Helena Martins', sala: 'Sala 201', bloco: 'Bloco C',
    inicio: '18:30', fim: '20:10', alunosPrevistos: 36,
  },
  projetos: {
    curso: 'Administração', periodo: 2, turno: 'noite', turma: 'ADM-2A',
    disciplina: 'Gestão de Projetos', professor: 'Rafael Almeida', sala: 'Sala 105', bloco: 'Bloco A',
    inicio: '18:30', fim: '20:10', alunosPrevistos: 30,
  },
  estruturas: {
    curso: 'Sistemas de Informação', periodo: 2, turno: 'noite', turma: 'SI-2B',
    disciplina: 'Estruturas de Dados', professor: 'André Ribeiro', sala: 'Laboratório 1', bloco: 'Bloco C',
    inicio: '20:20', fim: '22:00', alunosPrevistos: 34,
  },
} satisfies Record<string, Omit<AulaMuralDTO, 'id'>>;

// A semana começa no domingo, como Date.getUTCDay(). Os horários seguem o fuso do campus.
const aulasPorDia: (keyof typeof horarios)[][] = [
  [],
  ['materiais', 'interfaces', 'banco', 'estruturas'],
  ['logica', 'topografia', 'projetos'],
  ['logica', 'interfaces', 'banco', 'estruturas'],
  ['materiais', 'topografia', 'projetos'],
  ['materiais', 'interfaces', 'banco'],
  ['materiais', 'logica'],
];

export function gerarAulasDemo(agora: Date, semana = 0): MuralDTO {
  const inicio = inicioSemanaMural(agora, semana);
  const aulas: AulaMuralDTO[] = [];

  for (let dias = 0; dias < JANELA_MURAL_DIAS; dias++) {
    const data = deslocarDiaMural(inicio, dias);
    const diaSemana = new Date(`${data}T00:00:00Z`).getUTCDay();
    for (const codigo of aulasPorDia[diaSemana]) {
      const aula = horarios[codigo];
      aulas.push({
        ...aula,
        id: `demo-${data}-${codigo}`,
        inicio: fromZonedTime(`${data}T${aula.inicio}`, FUSO).toISOString(),
        fim: fromZonedTime(`${data}T${aula.fim}`, FUSO).toISOString(),
      });
    }
  }

  return { aulas, demonstracao: true };
}
