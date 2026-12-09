import { Router, type Request, type Response } from 'express';
import {
  esquemaAlunosTurmaMural, esquemaCancelarAulaMural, esquemaEditarAulaMural, esquemaNovaAulaMural,
} from '../../shared/gestaoMural';
import { esquemaUuid } from '../../shared/esquemas';
import type { DependenciasApp } from '../dependencias';
import * as gestao from '../services/gestaoMural';

export function criarRotasGestaoMural(deps: DependenciasApp) {
  const rotas = Router();
  rotas.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  function tratar(acao: (req: Request, res: Response) => Promise<unknown>) {
    return async (req: Request, res: Response, next: (erro: unknown) => void) => {
      try { await acao(req, res); } catch (erro) { next(erro); }
    };
  }
  const identificar = (req: Request) => esquemaUuid.parse(req.params.id);
  rotas.get('/', tratar(async (_req, res) => res.json(await gestao.listarGestao(deps))));
  rotas.post('/aulas', tratar(async (req, res) => {
    return res.status(201).json(await gestao.criarAula(deps, esquemaNovaAulaMural.parse(req.body)));
  }));
  rotas.patch('/aulas/:id', tratar(async (req, res) => {
    return res.json(await gestao.editarAula(deps, identificar(req), esquemaEditarAulaMural.parse(req.body)));
  }));
  rotas.delete('/aulas/:id', tratar(async (req, res) => {
    await gestao.excluirAula(deps, identificar(req));
    res.status(204).end();
  }));
  rotas.get('/aulas/:id/alunos', tratar(async (req, res) => {
    return res.json(await gestao.listarAlunos(deps, identificar(req)));
  }));
  rotas.patch('/aulas/:id/alunos', tratar(async (req, res) => {
    const { emails } = esquemaAlunosTurmaMural.parse(req.body);
    return res.json(await gestao.salvarAlunos(deps, identificar(req), emails));
  }));
  rotas.post('/aulas/:id/cancelar', tratar(async (req, res) => {
    const { motivo } = esquemaCancelarAulaMural.parse(req.body ?? {});
    return res.json(await gestao.cancelarAula(deps, identificar(req), motivo));
  }));
  return rotas;
}
