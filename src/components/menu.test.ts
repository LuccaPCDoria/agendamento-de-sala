import { describe, expect, it } from 'vitest';
import { itensDoMenu } from './menu';

describe('itensDoMenu', () => {
  it('professor tem 3 itens e não vê /salas', () => {
    const itens = itensDoMenu('usuario');
    expect(itens).toHaveLength(3);
    expect(itens.map((i) => i.rota)).not.toContain('/salas');
  });
  it('aluno acessa o Mural pelo menu', () => {
    expect(itensDoMenu('aluno').map((i) => i.rota)).toEqual(['/mural']);
  });
  it('admin tem 8 itens', () => {
    expect(itensDoMenu('admin')).toHaveLength(8);
  });
  it('todos os itens têm ícone e rótulos/rotas se mantêm', () => {
    const itens = itensDoMenu('admin');
    expect(itens.map((i) => i.rotulo)).toEqual(['Calendário', 'Minhas reservas', 'Aprovações', 'Salas', 'Usuários', 'Relatórios', 'Mural de horários', 'Gerenciar Mural']);
    expect(itens.map((i) => i.rota)).toEqual(['/', '/reservas', '/aprovacoes', '/salas', '/usuarios', '/relatorios', '/mural', '/gestao-mural']);
    for (const i of itens) expect(i.icone).toBeTruthy();
  });
});
