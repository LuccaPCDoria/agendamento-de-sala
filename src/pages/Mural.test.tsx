// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AulaMuralDTO, MuralDTO, Perfil } from '../../shared/tipos';
import Mural from './Mural';

vi.mock('../lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));

const base: AulaMuralDTO = {
  id: 'si-2b', curso: 'Sistemas de Informação', periodo: 2, turno: 'noite',
  disciplina: 'Banco de Dados', turma: 'SI-2B', professor: 'Márcia Martins',
  sala: 'Sala 201', bloco: 'Bloco C', inicio: '2026-11-25T21:30:00Z', fim: '2026-11-25T23:10:00Z',
  alunosPrevistos: 36,
};
const ficha: MuralDTO = {
  demonstracao: true,
  aulas: [base, {
    ...base, id: 'dd-3a', curso: 'Design Digital', periodo: 3, turno: 'tarde',
    disciplina: 'Design de Interfaces', turma: 'DD-3A', professor: 'André Freitas',
    sala: 'Estúdio 1', bloco: 'Bloco A', inicio: '2026-11-26T16:30:00Z', fim: '2026-11-26T18:10:00Z',
    alunosPrevistos: null,
  }],
};

const fetchMock = vi.fn<typeof fetch>();
const resposta = (mural = ficha) => ({ ok: true, json: async () => mural }) as Response;

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 10000 });

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-25T22:00:00Z'));
  fetchMock.mockReset().mockImplementation(async () => resposta());
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function montar(perfil?: Perfil) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><Mural perfil={perfil} /></MemoryRouter></QueryClientProvider>);
}

const admin: Perfil = { id: 'admin', nome: 'Admin', email: 'admin@example.test', papel: 'admin', ativo: true };

describe('Mural', () => {
  it('lê a agenda sem credenciais, agrupa as aulas e deixa combinar e limpar filtros', async () => {
    const user = userEvent.setup();
    montar();
    expect(await screen.findByRole('heading', { name: 'Banco de Dados' })).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith('/api/mural', {
      signal: expect.any(AbortSignal), credentials: 'omit', headers: { Accept: 'application/json' },
    });
    expect(screen.getByRole('heading', { name: 'Visão Aluno' })).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'Visão Professor' })).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox', { name: 'Nome do professor' })).not.toBeInTheDocument();
    expect(screen.getByText('Dados de demonstração')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'P2 · Sistemas de Informação' })).toBeVisible();
    expect(screen.getByText('Sala 201')).toBeVisible();
    expect(screen.getByText('Bloco C')).toBeVisible();
    expect(screen.getByText('18:30')).toBeVisible();
    expect(screen.getByText('Agora')).toBeVisible();
    expect(screen.getByText('Márcia Martins')).toBeVisible();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Curso' }), 'Sistemas de Informação');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Período' }), '2');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Turno' }), 'noite');
    const busca = screen.getByRole('searchbox', { name: 'Disciplina ou professor' });
    await user.type(busca, 'marcia');
    expect(screen.getByRole('status')).toHaveTextContent('1 aula · Filtros ativos');
    expect(screen.queryByText('Design de Interfaces')).toBeNull();
    await user.type(busca, ' silva');
    expect(screen.getByRole('heading', { name: 'Nenhuma aula encontrada' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(busca).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('2 aulas');
    expect(screen.getByRole('heading', { name: 'Design de Interfaces' })).toBeVisible();
  });

  it('permite ao administrador consultar a agenda docente e filtrar por data e nome', async () => {
    const user = userEvent.setup();
    montar(admin);
    await screen.findByRole('heading', { name: 'Banco de Dados' });
    screen.getByRole('tab', { name: 'Visão Aluno' }).focus();
    await user.keyboard('{ArrowRight}');
    const professor = screen.getByRole('tab', { name: 'Visão Professor', selected: true });
    expect(professor).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Hoje', pressed: true })).toBeVisible();
    expect(screen.getByText('36 alunos previstos')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Design de Interfaces' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Amanhã', pressed: false }));
    expect(screen.getByRole('heading', { name: 'Quinta-feira, 26 de novembro' })).toBeVisible();
    expect(screen.getByText('Previsão indisponível')).toBeVisible();
    const busca = screen.getByRole('searchbox', { name: 'Nome do professor' });
    await user.type(busca, 'andre');
    expect(screen.getByText('André Freitas')).toBeVisible();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Dia da semana' }), '7');
    expect(screen.getByRole('heading', { name: 'Nenhuma aula encontrada' })).toBeVisible();
    expect(screen.getByText(/domingo, 29 de novembro/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(screen.getByRole('button', { name: 'Hoje', pressed: true })).toBeVisible();
    expect(screen.getByText('36 alunos previstos')).toBeVisible();
  });

  it('informa o carregamento, recupera uma falha e mostra a agenda', async () => {
    let falhar: (resposta: Response) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => { falhar = resolve; }));
    const user = userEvent.setup();
    montar();
    expect(screen.getByRole('status')).toHaveTextContent('Carregando horários');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    falhar({ ok: false, status: 503 } as Response);
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os horários');
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('heading', { name: 'Banco de Dados' })).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('consulta a próxima semana e a terceira semana nas duas visões', async () => {
    fetchMock.mockImplementation(async (caminho) => {
      if (caminho === '/api/mural?semana=1') return resposta({
        demonstracao: true,
        aulas: [{ ...base, disciplina: 'Redes', inicio: '2026-12-02T21:30:00Z', fim: '2026-12-02T23:10:00Z' }],
      });
      if (caminho === '/api/mural?semana=3') return resposta({
        demonstracao: true,
        aulas: [{ ...base, disciplina: 'Arquitetura', inicio: '2026-12-16T21:30:00Z', fim: '2026-12-16T23:10:00Z' }],
      });
      return resposta();
    });
    const user = userEvent.setup();
    montar(admin);
    expect(await screen.findByRole('heading', { name: 'Banco de Dados' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Semana anterior' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Próxima semana' }));
    expect(await screen.findByRole('heading', { name: 'Redes' })).toBeVisible();
    const semana = screen.getByRole('combobox', { name: /^Semana$/ });
    await user.selectOptions(semana, '3');
    expect(await screen.findByRole('heading', { name: 'Arquitetura' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Redes' })).toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Visão Professor' }));
    const dia = screen.getByRole('combobox', { name: 'Dia da semana' });
    expect(semana).toHaveValue('3');
    expect(dia).toHaveValue('semana');
    expect(screen.getByRole('heading', { name: 'Quarta-feira, 16 de dezembro' })).toBeVisible();
    await user.selectOptions(dia, '4');
    expect(screen.getByText(/quinta-feira, 17 de dezembro/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(semana).toHaveValue('0');
    expect(await screen.findByRole('heading', { name: 'Banco de Dados' })).toBeVisible();
  });
});
