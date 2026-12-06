import type { RequestHandler } from 'express';
import { ERRO_SEMANA_MURAL, parseSemanaMural } from '../../shared/muralDatas';
import type { DependenciasApp } from '../dependencias';
import { invalido } from '../lib/erros';
import { listarMural } from '../services/mural';

export function criarControladorMural(deps: DependenciasApp): RequestHandler {
  return async (req, res, next) => {
    try {
      const semana = parseSemanaMural(req.query.semana);
      if (semana === null) throw invalido(ERRO_SEMANA_MURAL);
      const mural = await listarMural(deps, semana, req.usuario);
      res.set('Cache-Control', 'no-store').json(mural);
    } catch (erro) {
      next(erro);
    }
  };
}
