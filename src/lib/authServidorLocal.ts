import type { AuthChangeEvent, SignOut } from '@supabase/supabase-js';

interface Sessao {
  access_token: string;
}

type OuvinteAuth = (evento: AuthChangeEvent) => void;

export interface Autenticacao {
  getSession(): Promise<{ data: { session: Sessao | null } }>;
  signInWithPassword(credenciais: { email: string; password: string }): Promise<{ error: { message: string } | null }>;
  signOut(opcoes?: SignOut): Promise<unknown>;
  onAuthStateChange(ouvinte: OuvinteAuth): { data: { subscription: { unsubscribe(): void } } };
}

function lerToken(chave: string): string | null {
  try {
    return sessionStorage.getItem(chave);
  } catch {
    return null;
  }
}

export type ModoSessaoLocal = 'demo' | 'local';

export function criarAuthServidorLocal(modo: ModoSessaoLocal): Autenticacao {
  const chaveSessao = `agendamento-salas:${modo}:sessao`;
  const endpoint = `/api/${modo}`;
  const ouvintes = new Set<OuvinteAuth>();
  let token = lerToken(chaveSessao);

  function salvar(proximo: string | null) {
    token = proximo;
    try {
      if (proximo) sessionStorage.setItem(chaveSessao, proximo);
      else sessionStorage.removeItem(chaveSessao);
    } catch {
      // Com o armazenamento bloqueado, a sessão continua em memória.
    }
  }

  return {
    async getSession() {
      return { data: { session: token ? { access_token: token } : null } };
    },
    async signInWithPassword({ email, password }) {
      const resposta = await fetch(`${endpoint}/login`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, senha: password }),
      });
      if (resposta.status === 401) return { error: { message: 'Invalid login credentials' } };
      if (!resposta.ok) return { error: { message: 'Falha ao iniciar a sessão local' } };
      const sessao = await resposta.json() as Partial<Sessao>;
      if (!sessao || typeof sessao.access_token !== 'string' || !sessao.access_token) {
        return { error: { message: 'Sessão local inválida' } };
      }
      salvar(sessao.access_token);
      return { error: null };
    },
    async signOut() {
      const anterior = token;
      salvar(null);
      for (const ouvinte of ouvintes) ouvinte('SIGNED_OUT');
      if (!anterior) return;
      try {
        await fetch(`${endpoint}/logout`, {
          method: 'POST',
          credentials: 'omit',
          headers: { Authorization: `Bearer ${anterior}` },
        });
      } catch {
        // A sessão local já foi descartada.
      }
    },
    onAuthStateChange(ouvinte) {
      ouvintes.add(ouvinte);
      return { data: { subscription: { unsubscribe: () => { ouvintes.delete(ouvinte); } } } };
    },
  };
}
