import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { gerarAulasDemo } from './shared/muralDemo';
import { ERRO_SEMANA_MURAL, parseSemanaMural } from './shared/muralDatas';

export default defineConfig(({ command, mode }) => {
  const local = command === 'serve' && mode === 'banco-local';
  const demo = command === 'serve' && mode === 'mural-demo';
  return {
    server: { port: 5173 },
    define: { __BANCO_LOCAL__: JSON.stringify(local), ...(demo ? {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://127.0.0.1:54321'),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('mural-demo'),
    } : {}) },
    plugins: [react(), local && {
      name: 'banco-local',
      async configureServer(server) {
        const { criarBackendLocal } = await import('./server/local/backend');
        const { app, fechar } = criarBackendLocal(process.env.DATABASE_URL_LOCAL ?? '');
        server.httpServer?.once('close', () => { void fechar(); });
        server.middlewares.use((req, res, next) => req.url?.startsWith('/api/') ? app(req, res, next) : next());
      },
    }, demo && {
      name: 'mural-demo',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url ?? '/', 'http://localhost');
          if (req.method !== 'GET' || url.pathname !== '/api/mural') return next();
          const semanas = url.searchParams.getAll('semana');
          const semana = parseSemanaMural(semanas.length > 1 ? semanas : semanas[0]);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          if (semana === null) {
            res.statusCode = 400;
            res.end(JSON.stringify({ erro: ERRO_SEMANA_MURAL }));
          } else {
            res.end(JSON.stringify(gerarAulasDemo(new Date(), semana)));
          }
        });
      },
    }],
  };
});
