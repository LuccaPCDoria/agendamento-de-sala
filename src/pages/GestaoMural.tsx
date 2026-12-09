import { useQueryClient } from '@tanstack/react-query';
import { CalendarX2, Mail, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  MAX_ALUNOS_TURMA_MURAL, STATUS_EDITAVEIS_AULA_MURAL,
  type AulaMuralAdminDTO, type AvisoCancelamentoMural, type ReservaMuralDisponivelDTO, type StatusAulaMural,
} from '../../shared/gestaoMural';
import EstadoConsulta from '../components/EstadoConsulta';
import FormBotoes from '../components/FormBotoes';
import Modal from '../components/Modal';
import {
  cancelarAula, editarAula, excluirAula, publicarAula, salvarAlunos, useAlunosMural, useGestaoMural,
  type DadosAulaMural, type StatusEditavelMural,
} from '../consultas/gestaoMural';
import { normalizar } from '../filtros/filtrar';
import { formatarCampus, TURNOS } from '../mural/dados';
import { Botao } from '../ui/Botao';
import { Campo, classesCampo } from '../ui/Campo';
import { Cartao } from '../ui/Cartao';
import { EstadoVazio } from '../ui/EstadoVazio';
import { Selecao } from '../ui/Selecao';
import { Titulo } from '../ui/Titulo';

const STATUS: Record<StatusAulaMural, string> = {
  publicada: 'Publicada', inativa: 'Inativa', desatualizada: 'Desatualizada', cancelada: 'Cancelada',
};
const COR_STATUS: Record<StatusAulaMural, string> = {
  publicada: 'bg-primaria-suave text-primaria-forte',
  inativa: 'bg-neutro-suave text-neutro-forte',
  desatualizada: 'bg-coral-suave text-coral-forte',
  cancelada: 'bg-erro-suave text-erro-forte',
};

function mensagemAviso(aviso: AvisoCancelamentoMural | null) {
  if (!aviso) return '';
  const { situacao, destinatarios, aceitos, recusados } = aviso;
  switch (situacao) {
    case 'enviado': return `O servidor de e-mail aceitou o aviso para ${aceitos} endereço(s).`;
    case 'parcial': return `Aviso aceito para ${aceitos} de ${destinatarios} endereço(s). Recusados: ${recusados}.`;
    case 'falhou': return 'O servidor de e-mail não aceitou o aviso.';
    case 'sem_destinatarios': return 'Nenhum aviso enviado. A turma não tinha e-mails cadastrados.';
    case 'nao_configurado': return 'Nenhum aviso enviado. O e-mail institucional não está configurado.';
    case 'em_envio': return 'O envio do aviso está em andamento.';
    case 'simulado': return `Aviso simulado para ${destinatarios} endereço(s). Nenhum e-mail real foi enviado.`;
    case 'inconclusivo': return `Não foi possível confirmar o envio completo. Confirmados pelo servidor: ${aceitos} de ${destinatarios}.`;
  }
}

function dataHora(inicio: string, fim: string) {
  return `${formatarCampus(inicio, 'dd/MM/yyyy · HH:mm')}–${formatarCampus(fim, 'HH:mm')}`;
}

type Acao = { tipo: 'nova' } | { tipo: 'editar' | 'alunos' | 'cancelar' | 'excluir'; aula: AulaMuralAdminDTO };

interface DialogoProps {
  ocupado: boolean;
  fechar(): void;
}
type Executar = (operacao: () => Promise<string>) => void;

function EditorAula({ aula, reservas, ocupado, fechar, executar }: DialogoProps & {
  aula?: AulaMuralAdminDTO; reservas: ReservaMuralDisponivelDTO[]; executar: Executar;
}) {
  const [reserva, setReserva] = useState('');
  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const valores = new FormData(evento.currentTarget);
    const obter = (nome: string) => String(valores.get(nome) ?? '').trim();
    const previstos = obter('previstos');
    const dados: DadosAulaMural = {
      disciplina: obter('disciplina'), curso: obter('curso'), periodo: Number(obter('periodo')),
      turno: obter('turno') as DadosAulaMural['turno'], turma: obter('turma'), bloco: obter('bloco'),
      alunosPrevistos: previstos ? Number(previstos) : null,
    };
    const status = obter('status') as StatusEditavelMural;
    executar(async () => {
      if (aula) await editarAula(aula.id, { ...dados, status });
      else await publicarAula({ ...dados, reservaId: reserva });
      return aula ? 'Aula atualizada.' : 'Aula publicada no Mural.';
    });
  }
  return (
    <form className="space-y-4" onSubmit={salvar} aria-busy={ocupado}>
      {aula ? (
        <p className="text-sm text-suave">{dataHora(aula.inicio, aula.fim)} · {aula.sala} · {aula.professor}</p>
      ) : (
        <Selecao rotulo="Reserva aprovada" value={reserva} required onChange={(evento) => setReserva(evento.target.value)}>
          <option value="">Selecione a reserva</option>
          {reservas.map((item) => (
            <option key={item.id} value={item.id}>{dataHora(item.inicio, item.fim)} · {item.sala} · {item.finalidade}</option>
          ))}
        </Selecao>
      )}
      <Campo rotulo="Disciplina" name="disciplina" required maxLength={120} defaultValue={aula?.disciplina} />
      <Campo rotulo="Curso" name="curso" required maxLength={120} defaultValue={aula?.curso} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Período" name="periodo" type="number" min={1} max={32767} required defaultValue={aula?.periodo} />
        <Selecao rotulo="Turno" name="turno" required defaultValue={aula?.turno ?? ''}>
          <option value="">Selecione</option>
          {Object.entries(TURNOS).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
        </Selecao>
        <Campo rotulo="Turma" name="turma" required maxLength={80} defaultValue={aula?.turma} />
        <Campo rotulo="Bloco" name="bloco" required maxLength={80} defaultValue={aula?.bloco} />
      </div>
      <Campo rotulo="Alunos previstos (opcional)" name="previstos" type="number" min={0} max={2147483647} defaultValue={aula?.alunosPrevistos ?? ''} />
      {aula && (
        <>
          <Selecao rotulo="Situação no Mural" name="status" defaultValue={aula.status} aria-describedby="gestao-mural-status">
            {STATUS_EDITAVEIS_AULA_MURAL.map((status) => <option key={status} value={status}>{STATUS[status]}</option>)}
          </Selecao>
          <p id="gestao-mural-status" className="text-sm text-suave">Aulas inativas ou desatualizadas saem da grade pública. Use Cancelar aula para avisar a turma.</p>
        </>
      )}
      <FormBotoes aoCancelar={fechar} salvando={ocupado} textoEnviar={aula ? 'Salvar alterações' : 'Publicar aula'} />
    </form>
  );
}

function AlunosDaTurma({ aula, ocupado, fechar, executar }: DialogoProps & { aula: AulaMuralAdminDTO; executar: Executar }) {
  const consulta = useAlunosMural(aula.id);
  const [edicao, setEdicao] = useState<string>();
  const texto = edicao ?? consulta.data?.emails.join('\n') ?? '';
  function salvar(evento: FormEvent) {
    evento.preventDefault();
    const emails = [...new Set(texto.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
    executar(async () => {
      const resultado = await salvarAlunos(aula.id, emails);
      return `Lista da turma salva com ${resultado.emails.length} endereço(s).`;
    });
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-suave">{aula.curso} · {aula.periodo}º período · {aula.turma} · {TURNOS[aula.turno]}</p>
      <EstadoConsulta carregando={consulta.isPending} erro={consulta.isError ? 'Não foi possível consultar os e-mails.' : null}
        mensagem="Carregando lista da turma…" aoTentar={consulta.refetch} />
      {consulta.data && (
        <form className="space-y-4" onSubmit={salvar} aria-busy={ocupado}>
          <label className="block text-sm font-semibold" htmlFor="gestao-mural-emails">E-mails dos alunos</label>
          <textarea id="gestao-mural-emails" aria-describedby="gestao-mural-emails-ajuda"
            className={classesCampo} rows={7} value={texto} onChange={(evento) => setEdicao(evento.target.value)}
            placeholder="aluno@exemplo.edu.br" disabled={ocupado} />
          <p id="gestao-mural-emails-ajuda" className="text-sm text-suave">
            Cole até {MAX_ALUNOS_TURMA_MURAL} endereços, separados por quebra de linha ou vírgula. A lista vale para todas as aulas da mesma turma.
          </p>
          <FormBotoes aoCancelar={fechar} salvando={ocupado} textoEnviar="Salvar lista" />
        </form>
      )}
    </div>
  );
}

function ConfirmarCancelamento({ aula, ocupado, fechar, executar }: DialogoProps & { aula: AulaMuralAdminDTO; executar: Executar }) {
  const alunos = useAlunosMural(aula.id);
  const [motivo, setMotivo] = useState('');
  function confirmar(evento: FormEvent) {
    evento.preventDefault();
    executar(async () => {
      const cancelada = await cancelarAula(aula.id, motivo.trim());
      return `Aula cancelada. ${mensagemAviso(cancelada.aviso)}`;
    });
  }
  return (
    <form className="space-y-4" onSubmit={confirmar} aria-busy={ocupado}>
      <p><strong>{aula.disciplina} · {aula.turma}</strong><br /><span className="text-sm text-suave">{dataHora(aula.inicio, aula.fim)} · {aula.sala}</span></p>
      <EstadoConsulta carregando={alunos.isPending} erro={alunos.isError ? 'Não foi possível consultar a lista da turma.' : null}
        mensagem="Consultando destinatários…" aoTentar={alunos.refetch} />
      {alunos.data && (
        <p className="rounded-lg bg-coral-suave p-3 text-sm text-coral-forte">
          A aula sairá do Mural. {alunos.data.emails.length > 0
            ? `O sistema tentará avisar os ${alunos.data.emails.length} endereço(s) cadastrados na turma.`
            : 'A turma não tem e-mails cadastrados. Neste caso, nenhum aviso será enviado.'}
        </p>
      )}
      <Campo rotulo="Motivo para o aviso (opcional)" value={motivo} maxLength={500} disabled={ocupado}
        onChange={(evento) => setMotivo(evento.target.value)} />
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        <Botao variante="secundario" onClick={fechar} disabled={ocupado}>Voltar</Botao>
        <Botao type="submit" variante="perigo" disabled={!alunos.data || alunos.isError} carregando={ocupado}
          textoCarregando="Cancelando…">Confirmar cancelamento</Botao>
      </div>
    </form>
  );
}

function CartaoAula({ aula, abrir }: { aula: AulaMuralAdminDTO; abrir(acao: Acao): void }) {
  const cancelada = aula.status === 'cancelada';
  return (
    <Cartao as="li" className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{aula.disciplina} <span className="font-medium text-suave">· {aula.turma}</span></h2>
          <p className="text-sm text-suave">{aula.curso} · {aula.periodo}º período · {TURNOS[aula.turno]}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${COR_STATUS[aula.status]}`}>{STATUS[aula.status]}</span>
      </div>
      <p className="text-sm">{dataHora(aula.inicio, aula.fim)} · {aula.sala} · {aula.bloco} · {aula.professor}</p>
      {cancelada && (
        <div className="space-y-1 rounded-lg bg-neutro-suave p-3 text-sm text-neutro-forte">
          {aula.motivoCancelamento && <p>Motivo: {aula.motivoCancelamento}</p>}
          {aula.aviso && <p>{mensagemAviso(aula.aviso)}</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5 border-t pt-2">
        {!cancelada && <Botao variante="discreto" icone={<Pencil size={16} aria-hidden="true" />}
          onClick={() => abrir({ tipo: 'editar', aula })}>Editar</Botao>}
        <Botao variante="discreto" icone={<Mail size={16} aria-hidden="true" />}
          onClick={() => abrir({ tipo: 'alunos', aula })}>Lista da turma</Botao>
        {!cancelada && <Botao variante="perigoContorno" onClick={() => abrir({ tipo: 'cancelar', aula })}>Cancelar aula</Botao>}
        <Botao variante="discreto" icone={<Trash2 size={16} aria-hidden="true" />}
          disabled={aula.aviso?.situacao === 'em_envio'} onClick={() => abrir({ tipo: 'excluir', aula })}>Excluir</Botao>
      </div>
    </Cartao>
  );
}

const QUANTIDADE_PAGINA = 15;
const TITULOS = { nova: 'Publicar aula', editar: 'Editar aula', alunos: 'Lista da turma', cancelar: 'Cancelar aula', excluir: 'Excluir aula' };

export default function GestaoMural() {
  const consulta = useGestaoMural();
  const cache = useQueryClient();
  const [acao, setAcao] = useState<Acao>();
  const [status, setStatus] = useState('');
  const [busca, setBusca] = useState('');
  const [limite, setLimite] = useState(QUANTIDADE_PAGINA);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const agora = Date.now();
  const termo = normalizar(busca);
  const aulas = (consulta.data?.aulas ?? [])
    .filter((aula) => (!status || aula.status === status) &&
      (!termo || [aula.disciplina, aula.turma, aula.curso, aula.professor].some((texto) => normalizar(texto).includes(termo))))
    .sort((a, b) => {
      const da = Date.parse(a.inicio);
      const db = Date.parse(b.inicio);
      if (da < agora && db < agora) return db - da;
      if (da < agora || db < agora) return da < agora ? 1 : -1;
      return da - db;
    });
  const reservas = consulta.data?.reservas ?? [];

  function abrir(proxima: Acao) {
    setErro('');
    setMensagem('');
    setAcao(proxima);
  }
  function fechar() {
    setErro('');
    setAcao(undefined);
  }
  async function executar(operacao: () => Promise<string>) {
    setOcupado(true);
    setErro('');
    try {
      setMensagem(await operacao());
      setAcao(undefined);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['gestao-mural'] }),
        cache.invalidateQueries({ queryKey: ['alunos-mural'] }),
        cache.invalidateQueries({ queryKey: ['mural'] }),
      ]);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir a operação.');
    } finally {
      setOcupado(false);
    }
  }
  const dialogo = { fechar, ocupado, executar };

  return (
    <div className="space-y-5">
      <Titulo subtitulo="Publique reservas aprovadas, gerencie as turmas e avise os alunos sobre cancelamentos."
        acao={consulta.data && reservas.length > 0 && <Botao icone={<Plus size={16} aria-hidden="true" />}
          onClick={() => abrir({ tipo: 'nova' })}>Publicar aula</Botao>}>Gerenciar Mural</Titulo>

      <EstadoConsulta carregando={consulta.isPending} erro={consulta.isError ? 'Não foi possível carregar as aulas.' : null}
        aoTentar={consulta.refetch} mensagem="Carregando gestão do Mural…" />
      {mensagem && <p role="status" className="rounded-lg border bg-superficie px-4 py-3 text-sm">{mensagem}</p>}

      {consulta.data && (
        <>
          {reservas.length === 0 && <p className="text-sm text-suave">Para publicar uma nova aula, aprove uma reserva ainda vinculável.</p>}
          <Cartao className="grid gap-3 p-4 sm:grid-cols-2" role="search" aria-label="Filtrar aulas">
            <Campo rotulo="Buscar aula" value={busca} placeholder="Disciplina, curso, turma ou professor"
              onChange={(e) => { setBusca(e.target.value); setLimite(QUANTIDADE_PAGINA); }} />
            <Selecao rotulo="Situação" value={status} onChange={(e) => { setStatus(e.target.value); setLimite(QUANTIDADE_PAGINA); }}>
              <option value="">Todas as situações</option>
              {Object.entries(STATUS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
            </Selecao>
          </Cartao>

          {aulas.length ? (
            <>
              <p className="text-sm text-suave">Exibindo {Math.min(limite, aulas.length)} de {aulas.length} aula(s).</p>
              <ul className="grid gap-3">
                {aulas.slice(0, limite).map((aula) => <CartaoAula key={aula.id} aula={aula} abrir={abrir} />)}
              </ul>
              {limite < aulas.length && <Botao variante="secundario" onClick={() => setLimite(limite + QUANTIDADE_PAGINA)}>Mostrar mais aulas</Botao>}
            </>
          ) : <EstadoVazio icone={CalendarX2} mensagem="Nenhuma aula encontrada." />}
        </>
      )}

      {acao && (
        <Modal titulo={TITULOS[acao.tipo]} aoFechar={() => { if (!ocupado) fechar(); }}>
          {erro && <p role="alert" className="mb-4 rounded-lg bg-erro-suave p-3 text-sm text-erro-forte">{erro}</p>}
          {acao.tipo === 'nova' && <EditorAula reservas={reservas} {...dialogo} />}
          {acao.tipo === 'editar' && <EditorAula aula={acao.aula} reservas={reservas} {...dialogo} />}
          {acao.tipo === 'alunos' && <AlunosDaTurma aula={acao.aula} {...dialogo} />}
          {acao.tipo === 'cancelar' && <ConfirmarCancelamento aula={acao.aula} {...dialogo} />}
          {acao.tipo === 'excluir' && (
            <div className="space-y-4">
              <p>Excluir a aula de <strong>{acao.aula.disciplina} · {acao.aula.turma}</strong> da gestão do Mural?</p>
              <p className="text-sm text-suave">A exclusão é definitiva e não dispara avisos. Para informar aos alunos que não haverá aula, use Cancelar aula.</p>
              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Botao variante="secundario" onClick={fechar} disabled={ocupado}>Voltar</Botao>
                <Botao variante="perigo" carregando={ocupado} textoCarregando="Excluindo…"
                  onClick={() => void executar(async () => { await excluirAula(acao.aula.id); return 'Aula excluída do Mural.'; })}>
                  Confirmar exclusão
                </Botao>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
