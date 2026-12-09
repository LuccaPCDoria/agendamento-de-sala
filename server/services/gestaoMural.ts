import type { AvisoCancelamentoMural, DadosEditarAulaMural, DadosNovaAulaMural } from '../../shared/gestaoMural';
import type { DependenciasApp } from '../dependencias';
import { conflito, naoEncontrado } from '../lib/erros';
import type { AulaMuralAdmin, RepoGestaoMural } from '../repositories/gestaoMural';

function comDatasISO<T extends { inicio: Date; fim: Date }>(item: T) {
  return { ...item, inicio: item.inicio.toISOString(), fim: item.fim.toISOString() };
}

async function obterAula(repo: RepoGestaoMural, id: string, bloquear = false) {
  const aula = await repo.buscarAula(id, bloquear);
  if (!aula) throw naoEncontrado('Aula não encontrada.');
  return aula;
}

export async function listarGestao(deps: DependenciasApp) {
  const repo = deps.repos.gestaoMural;
  const aulas = await repo.listarAulas();
  const reservas = await repo.listarReservasDisponiveis(deps.agora());
  return { aulas: aulas.map(comDatasISO), reservas: reservas.map(comDatasISO) };
}

export async function criarAula(deps: DependenciasApp, dados: DadosNovaAulaMural) {
  return deps.transacao(async ({ gestaoMural: repo }) => {
    const id = await repo.criarAula(dados);
    if (!id) throw conflito('Selecione uma reserva aprovada que ainda esteja disponível para publicação.');
    return comDatasISO(await obterAula(repo, id));
  });
}

export async function editarAula(deps: DependenciasApp, id: string, dados: DadosEditarAulaMural) {
  return deps.transacao(async ({ gestaoMural: repo }) => {
    const aula = await obterAula(repo, id, true);
    if (aula.status === 'cancelada') throw conflito('Uma aula cancelada não pode ser editada.');
    await repo.editarAula(id, dados);
    return comDatasISO(await obterAula(repo, id));
  });
}

export async function excluirAula(deps: DependenciasApp, id: string) {
  await deps.transacao(async ({ gestaoMural: repo }) => {
    const aula = await obterAula(repo, id, true);
    if (aula.aviso?.situacao === 'em_envio') throw conflito('Aguarde o resultado do envio antes de excluir a aula.');
    await repo.excluirAula(id);
  });
}

export async function listarAlunos(deps: DependenciasApp, id: string) {
  const repo = deps.repos.gestaoMural;
  return { emails: await repo.listarAlunos(await obterAula(repo, id)) };
}

export async function salvarAlunos(deps: DependenciasApp, id: string, emails: string[]) {
  return deps.transacao(async ({ gestaoMural: repo }) => {
    const aula = await obterAula(repo, id, true);
    await repo.salvarAlunos(aula, emails);
    return { emails };
  });
}

function avisoInicial(alunos: number, envioDisponivel: boolean): AvisoCancelamentoMural {
  const situacao = alunos === 0 ? 'sem_destinatarios' : envioDisponivel ? 'em_envio' : 'nao_configurado';
  return { situacao, destinatarios: alunos, aceitos: 0, recusados: 0 };
}

export type EnviarAvisoMural = (aula: AulaMuralAdmin, emails: string[]) => Promise<AvisoCancelamentoMural>;

export async function cancelarAula(deps: DependenciasApp, id: string, motivo?: string) {
  const enviar = deps.enviarAvisoMural;
  const { aula, emails } = await deps.transacao(async ({ gestaoMural: repo }) => {
    const atual = await obterAula(repo, id, true);
    // Uma segunda solicitação apenas consulta o estado já registrado.
    if (atual.status === 'cancelada') return { aula: atual, emails: [] };
    const lista = await repo.listarAlunos(atual);
    const aviso = avisoInicial(lista.length, Boolean(enviar));
    await repo.marcarCancelada(id, motivo || null, aviso);
    return {
      aula: { ...atual, status: 'cancelada' as const, motivoCancelamento: motivo || null, aviso },
      emails: lista,
    };
  });
  if (!enviar || !emails.length) return comDatasISO(aula);

  let aviso: AvisoCancelamentoMural;
  try {
    aviso = await enviar(aula, emails);
  } catch {
    // Em caso de erro de transporte, não se presume se o provedor aceitou o envio.
    aviso = { situacao: 'inconclusivo', destinatarios: emails.length, aceitos: 0, recusados: 0 };
  }
  await deps.transacao(({ gestaoMural: repo }) => repo.registrarResultadoAviso(id, aviso));
  return comDatasISO({ ...aula, aviso });
}
