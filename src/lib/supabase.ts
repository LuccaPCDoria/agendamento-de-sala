import { createClient } from '@supabase/supabase-js';
import { criarAuthServidorLocal, type Autenticacao } from './authServidorLocal';

declare const __BANCO_LOCAL__: boolean;
const local = typeof __BANCO_LOCAL__ !== 'undefined' && __BANCO_LOCAL__;

export const supabase: { auth: Autenticacao } = local ? { auth: criarAuthServidorLocal('local') } : createClient(
  import.meta.env.VITE_SUPABASE_URL as string,
  import.meta.env.VITE_SUPABASE_ANON_KEY as string,
);
