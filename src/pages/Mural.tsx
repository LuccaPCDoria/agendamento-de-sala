import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { BotaoTema } from '../ui/BotaoTema';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen, CalendarDays, CalendarX2, ChevronLeft, ChevronRight, CircleAlert, Clock, GraduationCap,
  LoaderCircle, MapPin, RotateCcw, Users,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { inicioSemanaMural, JANELA_MURAL_DIAS, MAX_SEMANAS_MURAL } from '../../shared/muralDatas';
import type { AulaMuralDTO, MuralDTO, Perfil } from '../../shared/tipos';
import { filtroAtivo } from '../filtros/filtrar';
import {
  agruparAulas, agruparAulasPorDia, buscarMural, dataCampus, dataDoProfessor, DIAS, deslocarDia,
  FILTROS_ALUNO_VAZIOS, filtrarAulasAluno, filtrarAulasProfessor, formatarCampus, TURNOS,
} from '../mural/dados';
import type { DiaProfessor, FiltrosAluno } from '../mural/dados';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';
import { Selecao } from '../ui/Selecao';
import { Cartao } from '../ui/Cartao';
import { Titulo } from '../ui/Titulo';

type Visao = 'aluno' | 'professor';

function contador(quantidade: number, singular: string, plural: string) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

function rotuloDoDia(data: Date | string) {
  return formatarCampus(data, "EEEE, d 'de' MMMM");
}

function rotuloSemana(agora: Date, semana: number) {
  const inicio = inicioSemanaMural(agora, semana);
  const fim = deslocarDia(inicio, JANELA_MURAL_DIAS - 1);
  const anoAtual = dataCampus(agora).slice(0, 4);
  const formato = inicio.startsWith(anoAtual) && dataCampus(fim).startsWith(anoAtual) ? 'dd/MM' : 'dd/MM/yy';
  const titulo = semana === 0 ? 'Esta semana' : `Em ${contador(semana, 'semana', 'semanas')}`;
  return `${titulo} · ${formatarCampus(deslocarDia(inicio, 0), formato)} a ${formatarCampus(fim, formato)}`;
}

function SeletorSemana({ agora, semana, aoMudar }: {
  agora: Date; semana: number; aoMudar: (semana: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2" role="group" aria-label="Navegação por semana">
      <Botao variante="secundario" aria-label="Semana anterior" disabled={semana === 0}
        onClick={() => aoMudar(semana - 1)} icone={<ChevronLeft size={19} aria-hidden="true" />} />
      <Selecao rotulo="Semana" value={semana} onChange={(evento) => aoMudar(Number(evento.target.value))}>
        {Array.from({ length: MAX_SEMANAS_MURAL + 1 }, (_, indice) => (
          <option key={indice} value={indice}>{rotuloSemana(agora, indice)}</option>
        ))}
      </Selecao>
      <Botao variante="secundario" aria-label="Próxima semana" disabled={semana === MAX_SEMANAS_MURAL}
        onClick={() => aoMudar(semana + 1)} icone={<ChevronRight size={19} aria-hidden="true" />} />
    </div>
  );
}

function Busca({ visao, valor, aoMudar }: {
  visao: Visao; valor: string; aoMudar: (valor: string) => void;
}) {
  return (
    <div className="min-w-0">
      <Campo
        rotulo={visao === 'aluno' ? 'Disciplina ou professor' : 'Nome do professor'}
        type="search"
        placeholder={visao === 'aluno' ? 'Buscar disciplina ou professor' : 'Buscar professor'}
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
      />
    </div>
  );
}

function FiltrosDoAluno({ aulas, filtros, aoMudar }: {
  aulas: AulaMuralDTO[]; filtros: FiltrosAluno; aoMudar: (filtros: FiltrosAluno) => void;
}) {
  const cursos = Array.from(new Set([...aulas.map((aula) => aula.curso), filtros.curso]))
    .filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const periodos = Array.from(new Set([...aulas.map((aula) => aula.periodo), Number(filtros.periodo)]))
    .filter(Boolean).sort((a, b) => a - b);
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Busca visao="aluno" valor={filtros.busca} aoMudar={(busca) => aoMudar({ ...filtros, busca })} />
      <Selecao rotulo="Curso" value={filtros.curso} onChange={(e) => aoMudar({ ...filtros, curso: e.target.value })}>
        <option value="">Todos os cursos</option>
        {cursos.map((curso) => <option key={curso}>{curso}</option>)}
      </Selecao>
      <Selecao rotulo="Período" value={filtros.periodo} onChange={(e) => aoMudar({ ...filtros, periodo: e.target.value })}>
        <option value="">Todos os períodos</option>
        {periodos.map((periodo) => <option key={periodo} value={periodo}>{periodo}º período</option>)}
      </Selecao>
      <Selecao rotulo="Turno" value={filtros.turno} onChange={(e) => aoMudar({ ...filtros, turno: e.target.value })}>
        <option value="">Todos os turnos</option>
        {Object.entries(TURNOS).map(([turno, rotulo]) => <option key={turno} value={turno}>{rotulo}</option>)}
      </Selecao>
    </div>
  );
}

function FiltrosDoProfessor({ dia, busca, aoMudarDia, aoMudarBusca, pessoal }: {
  pessoal?: boolean; dia: DiaProfessor; busca: string; aoMudarDia: (dia: DiaProfessor) => void; aoMudarBusca: (busca: string) => void;
}) {
  const id = useId();
  const valorDia = typeof dia === 'number' || dia === 'semana' ? String(dia) : '';
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="space-y-1 text-sm">
        <span id={id}>Data</span>
        <div className="flex gap-2" role="group" aria-labelledby={id}>
          <Botao variante={dia === 'hoje' ? 'principal' : 'secundario'} type="button" aria-pressed={dia === 'hoje'} onClick={() => aoMudarDia('hoje')}>Hoje</Botao>
          <Botao variante={dia === 'amanha' ? 'principal' : 'secundario'} type="button" aria-pressed={dia === 'amanha'} onClick={() => aoMudarDia('amanha')}>Amanhã</Botao>
        </div>
      </div>
      <Selecao rotulo="Dia da semana" value={valorDia} onChange={(e) => aoMudarDia(e.target.value === 'semana' ? 'semana' : Number(e.target.value))}>
        <option value="" disabled>Selecionar dia</option>
        <option value="semana">Todos os dias</option>
        {DIAS.map((rotulo, indice) => <option key={rotulo} value={indice + 1}>{rotulo}</option>)}
      </Selecao>
      {!pessoal && <Busca visao="professor" valor={busca} aoMudar={aoMudarBusca} />}
    </div>
  );
}

function LinhaAula({ aula, agora, aluno }: { aula: AulaMuralDTO; agora: Date; aluno: boolean }) {
  const hoje = dataCampus(aula.inicio) === dataCampus(agora);
  const emAula = Date.parse(aula.inicio) <= agora.getTime() && agora.getTime() < Date.parse(aula.fim);
  return (
    <li className="grid gap-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2 font-numero">
          <Clock size={16} aria-hidden="true" />
          <span><time dateTime={aula.inicio}>{formatarCampus(aula.inicio, 'HH:mm')}</time>–<time dateTime={aula.fim}>{formatarCampus(aula.fim, 'HH:mm')}</time></span>
        </div>
        <div className="flex flex-wrap gap-2 text-suave">
          {aluno && <span>{formatarCampus(aula.inicio, 'EEEE, dd/MM')}</span>}
          {emAula && <span className="rounded-full bg-primaria-botao px-2 py-1 text-xs text-primaria-botao-texto">Agora</span>}
          {aluno && hoje && !emAula && <span className="rounded-full bg-primaria-suave px-2 py-1 text-xs font-bold text-primaria-forte">Hoje</span>}
        </div>
      </div>
      <div className="min-w-0">
        <h4>{aula.disciplina}</h4>
        <p>{aula.turma}</p>
      </div>
      <div className="flex items-start gap-2">
        <MapPin size={17} aria-hidden="true" />
        <div><strong>{aula.sala}</strong><p>{aula.bloco}</p></div>
      </div>
      <div className="flex items-start gap-2">
        <Users size={17} aria-hidden="true" />
        <div>
          <strong>{aula.professor}</strong>
          {!aluno && <p>{aula.alunosPrevistos === null ? 'Previsão indisponível' : contador(aula.alunosPrevistos, 'aluno previsto', 'alunos previstos')}</p>}
        </div>
      </div>
    </li>
  );
}

function GrupoAulas({ aulas, agora, aluno, titulo, turno }: {
  aulas: AulaMuralDTO[]; agora: Date; aluno: boolean; titulo: string; turno?: string;
}) {
  const id = useId();
  const Icone = aluno ? BookOpen : CalendarDays;
  return (
    <Cartao as="section" className="overflow-hidden" aria-labelledby={id}>
      <div className="flex flex-wrap items-center gap-2 border-b bg-superficie-2 px-4 py-3 font-bold">
        <span className="text-primaria-forte"><Icone size={19} aria-hidden="true" /></span>
        <h3 id={id}>{titulo}</h3>
        {turno && <span className="rounded-full bg-primaria-suave px-2 py-1 text-xs font-bold text-primaria-forte">{turno}</span>}
      </div>
      <ul className="divide-y" role="list">
        {aulas.map((aula) => <LinhaAula key={aula.id} aula={aula} agora={agora} aluno={aluno} />)}
      </ul>
    </Cartao>
  );
}

export default function Mural({ perfil }: { perfil?: Perfil }) {
  const podeAlternarVisao = perfil?.papel === 'admin';
  const pessoal = perfil && perfil.papel !== 'admin';
  const [visao, setVisao] = useState<Visao>(perfil?.papel === 'usuario' ? 'professor' : 'aluno');
  const Container = perfil ? 'div' : 'main';
  const [filtrosAluno, setFiltrosAluno] = useState(FILTROS_ALUNO_VAZIOS);
  const [diaProfessor, setDiaProfessor] = useState<DiaProfessor>('hoje');
  const [buscaProfessor, setBuscaProfessor] = useState('');
  const [semana, setSemana] = useState(0);
  const [agora, setAgora] = useState(() => new Date(Date.now()));
  const idAbas = useId();
  const idResultados = useId();
  const secaoFiltros = useRef<HTMLElement>(null);
  const tituloResultados = useRef<HTMLHeadingElement>(null);
  const hoje = dataCampus(agora);

  useEffect(() => {
    const atualizar = () => setAgora(new Date(Date.now()));
    const intervalo = window.setInterval(atualizar, 30_000);
    window.addEventListener('focus', atualizar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener('focus', atualizar);
    };
  }, []);

  const mural = useQuery({
    queryKey: ['mural', hoje, semana, perfil?.id],
    queryFn: ({ signal }) => pessoal ? api<MuralDTO>('/mural/minhas', { query: { semana: String(semana) } }) : buscarMural(signal, semana),
    retry: false,
    staleTime: 30_000,
  });
  const aluno = visao === 'aluno';
  const diaPadrao = semana === 0 ? 'hoje' : 'semana';
  const temFiltros = aluno ? filtroAtivo(filtrosAluno) : diaProfessor !== diaPadrao || !!buscaProfessor.trim();
  const inicio = deslocarDia(inicioSemanaMural(agora, semana), 0);
  const diaSelecionado = dataDoProfessor(inicio, diaProfessor);
  const dataSelecionada = diaSelecionado ? dataCampus(diaSelecionado) : null;
  const aulas = mural.data?.aulas ?? [];
  const filtradas = aluno ? filtrarAulasAluno(aulas, filtrosAluno)
    : filtrarAulasProfessor(aulas, dataSelecionada, buscaProfessor);
  const grupos = aluno ? agruparAulas(filtradas) : [];
  const mostrarProximas = Boolean(pessoal && !aluno && diaProfessor === 'hoje' && !buscaProfessor.trim() && !filtradas.length && aulas.length);
  const agendaProfessor = aluno ? [] : [...agruparAulasPorDia(mostrarProximas ? aulas : filtradas)];
  const amanha = dataCampus(deslocarDia(hoje, 1));

  function mudarSemana(proxima: number) {
    setSemana(proxima);
    if (typeof diaProfessor !== 'number') setDiaProfessor(proxima === 0 ? 'hoje' : 'semana');
  }

  function mudarDiaProfessor(dia: DiaProfessor) {
    if (dia === 'hoje' || dia === 'amanha') setSemana(0);
    setDiaProfessor(dia);
  }

  function limparFiltros() {
    secaoFiltros.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    if (aluno) setFiltrosAluno(FILTROS_ALUNO_VAZIOS);
    else {
      setDiaProfessor(diaPadrao);
      setBuscaProfessor('');
    }
  }

  function tentarNovamente() {
    tituloResultados.current?.focus();
    void mural.refetch();
  }

  function navegarAbas(evento: KeyboardEvent<HTMLButtonElement>) {
    const { key } = evento;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
    evento.preventDefault();
    const destino = key === 'Home' ? 'aluno' : key === 'End' ? 'professor' : aluno ? 'professor' : 'aluno';
    setVisao(destino);
    document.getElementById(`${idAbas}-${destino}`)?.focus();
  }

  return (
    <Container className={perfil ? "space-y-4" : "mx-auto max-w-6xl space-y-4 p-4 md:p-6"}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Titulo subtitulo="Consulte as próximas aulas, salas e professores do campus.">Mural de horários</Titulo>
        </div>
        {!perfil && <div className="flex items-center gap-3"><Link to="/login" className="rounded-full border border-borda-campo px-4 py-2 text-sm font-bold text-primaria-forte hover:bg-superficie-2 focus-visible:ring-2 focus-visible:ring-primaria">Entrar</Link><BotaoTema /></div>}
        {mural.data?.demonstracao && <span className="rounded-full bg-primaria-suave px-2 py-1 text-xs font-bold text-primaria-forte">Dados de demonstração</span>}
      </header>

      <div className="flex flex-wrap items-end justify-between gap-3">
        {!podeAlternarVisao ? <h2 className="font-bold text-texto">{aluno ? 'Visão Aluno' : 'Visão Professor'}</h2> : <div className="flex flex-wrap gap-2" role="tablist" aria-label="Visões do mural">
          <Botao
            type="button" role="tab" id={`${idAbas}-aluno`} aria-controls={`${idAbas}-agenda`}
            variante={aluno ? 'principal' : 'secundario'} aria-selected={aluno} tabIndex={aluno ? 0 : -1}
            onClick={() => setVisao('aluno')} onKeyDown={navegarAbas}
          >
            <GraduationCap size={19} aria-hidden="true" /> Visão Aluno
          </Botao>
          <Botao
            type="button" role="tab" id={`${idAbas}-professor`} aria-controls={`${idAbas}-agenda`}
            variante={!aluno ? 'principal' : 'secundario'} aria-selected={!aluno} tabIndex={aluno ? -1 : 0}
            onClick={() => setVisao('professor')} onKeyDown={navegarAbas}
          >
            <BookOpen size={18} aria-hidden="true" /> Visão Professor
          </Botao>
        </div>}
        <SeletorSemana agora={agora} semana={semana} aoMudar={mudarSemana} />
      </div>

      <div id={`${idAbas}-agenda`} role={podeAlternarVisao ? 'tabpanel' : undefined} aria-labelledby={podeAlternarVisao ? `${idAbas}-${visao}` : undefined}>
        {!(aluno && pessoal) && <section ref={secaoFiltros} className="rounded-2xl border bg-superficie p-4" aria-label="Filtros da agenda">
          {aluno ? <FiltrosDoAluno aulas={aulas} filtros={filtrosAluno} aoMudar={setFiltrosAluno} />
            : <FiltrosDoProfessor pessoal={Boolean(pessoal)} dia={diaProfessor} busca={buscaProfessor} aoMudarBusca={setBuscaProfessor} aoMudarDia={mudarDiaProfessor} />}
        </section>}

        <section className="space-y-3" aria-labelledby={idResultados}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 ref={tituloResultados} id={idResultados} tabIndex={-1}>{aluno ? 'Aulas por turma' : 'Agenda do professor'}</h2>
              <p role="status" className={mural.data ? undefined : 'sr-only'}>
                {mural.isPending ? 'Carregando horários…' : mural.data
                  ? `${contador(filtradas.length, 'aula', 'aulas')}${temFiltros ? ' · Filtros ativos' : ''}` : ''}
              </p>
            </div>
            {temFiltros && (
              <Botao variante="secundario"  icone={<RotateCcw size={16} aria-hidden="true" />} onClick={limparFiltros}>
                Limpar filtros
              </Botao>
            )}
          </div>

          {mural.isPending && (
            <div className="grid justify-items-center gap-2 rounded-2xl border bg-superficie p-6 text-center text-suave" aria-hidden="true">
              <LoaderCircle className="motion-safe:animate-spin" size={26} />
              <p>Carregando horários…</p>
            </div>
          )}
          {mural.isError && (
            <div className="grid justify-items-center gap-2 rounded-2xl border bg-superficie p-6 text-center text-suave">
              <CircleAlert size={26} aria-hidden="true" />
              <p role="alert">Não foi possível {mural.data ? 'atualizar' : 'carregar'} os horários. Tente novamente.</p>
              <Botao
                variante="secundario" onClick={tentarNovamente} carregando={mural.isFetching}
                textoCarregando="Tentando novamente…"
              >
                Tentar novamente
              </Botao>
            </div>
          )}
          {mural.data && !mostrarProximas && filtradas.length === 0 && (
            <div className="grid justify-items-center gap-2 rounded-2xl border bg-superficie p-6 text-center text-suave">
              <CalendarX2 size={27} aria-hidden="true" />
              <h3>Nenhuma aula encontrada</h3>
              <p>{aluno ? aulas.length ? 'Ajuste os filtros para ver outras aulas.' : 'Ainda não há aulas publicadas para esta semana.'
                : `Não há aulas ${diaSelecionado ? `para ${rotuloDoDia(diaSelecionado)}` : 'na semana selecionada'}${buscaProfessor.trim() ? ' com esse nome de professor' : ''}. Escolha outra data ou ajuste a busca.`}</p>
            </div>
          )}
          {aluno && grupos.map((grupo) => {
            const [aula] = grupo;
            return (
              <GrupoAulas
                key={JSON.stringify([aula.curso, aula.periodo, aula.turno])} aulas={grupo} agora={agora} aluno={aluno}
                titulo={`P${aula.periodo} · ${aula.curso}`} turno={TURNOS[aula.turno]}
              />
            );
          })}
          {mostrarProximas && (
            <div role="status">
              <h3 className="font-bold text-texto">Próximas aulas da semana</h3>
              <p className="text-suave">Hoje você não tem aulas agendadas.</p>
            </div>
          )}
          {agendaProfessor.map(([data, ocorrencias]) => {
            const titulo = rotuloDoDia(ocorrencias[0].inicio);
            return (
              <GrupoAulas
                key={data} aulas={ocorrencias} agora={agora} aluno={false}
                titulo={titulo[0].toLocaleUpperCase('pt-BR') + titulo.slice(1)}
                turno={data === hoje ? 'Hoje' : data === amanha ? 'Amanhã' : undefined}
              />
            );
          })}
          {mural.data && (mostrarProximas || filtradas.length > 0) && (
            <p className="flex items-center gap-2 text-sm text-suave"><Clock size={15} aria-hidden="true" /> Horário de Brasília</p>
          )}
        </section>
      </div>
    </Container>
  );
}
