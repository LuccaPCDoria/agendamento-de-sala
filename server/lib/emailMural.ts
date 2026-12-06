import nodemailer from 'nodemailer';
import { formatInTimeZone } from 'date-fns-tz';
import { FUSO } from '../../shared/constantes';
import type { AvisoCancelamentoMural } from '../../shared/gestaoMural';
import type { AulaMuralAdmin } from '../repositories/gestaoMural';
import type { EnviarAvisoMural } from '../services/gestaoMural';

export function montarAvisoCancelamento(aula: AulaMuralAdmin, instituicao: string, appUrl: string) {
  const data = formatInTimeZone(aula.inicio, FUSO, 'dd/MM/yyyy');
  const inicio = formatInTimeZone(aula.inicio, FUSO, 'HH:mm');
  const fim = formatInTimeZone(aula.fim, FUSO, 'HH:mm');
  const texto = [
    'Prezados(as) estudantes,',
    '',
    'Informamos que a aula abaixo foi cancelada.',
    '',
    `Disciplina: ${aula.disciplina}`,
    `Curso e turma: ${aula.curso} · ${aula.turma}`,
    `Data e horário: ${data}, das ${inicio} às ${fim} (horário de Brasília)`,
    `Local previsto: ${aula.sala} · ${aula.bloco}`,
    ...(aula.motivoCancelamento ? [`Motivo: ${aula.motivoCancelamento}`] : []),
    '',
    URL.canParse(appUrl) ? `Acompanhe atualizações no Mural: ${new URL('/mural', appUrl).href}` : 'Acompanhe as próximas orientações pelos canais oficiais da instituição.',
    '',
    'Atenciosamente,',
    `Coordenação Acadêmica · ${instituicao}`,
  ].join('\n');
  const assunto = `${instituicao} | Aula cancelada: ${aula.disciplina.replace(/\s+/g, ' ')} (${aula.turma.replace(/\s+/g, ' ')})`;
  return { assunto, texto };
}

export function criarEnvioAvisoMural(cfg: {
  usuario: string; senha: string; instituicao: string; appUrl: string;
}): EnviarAvisoMural {
  return async (aula, emails) => {
    const transporte = nodemailer.createTransport({
      service: 'gmail', pool: true, maxConnections: 2,
      connectionTimeout: 4000, greetingTimeout: 4000, socketTimeout: 6500,
      auth: { user: cfg.usuario, pass: cfg.senha },
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const aceitos = new Set<string>();
    const recusados = new Set<string>();
    const lotes = Array.from({ length: Math.ceil(emails.length / 50) }, (_, i) => emails.slice(i * 50, (i + 1) * 50));
    try {
      const { assunto, texto } = montarAvisoCancelamento(aula, cfg.instituicao, cfg.appUrl);
      const envios = Promise.allSettled(lotes.map(async (lote) => {
        const resultado = await transporte.sendMail({
          from: { name: `Coordenação Acadêmica · ${cfg.instituicao}`, address: cfg.usuario },
          bcc: lote,
          subject: assunto,
          text: texto,
        });
        for (const endereco of resultado.accepted) aceitos.add(String(endereco).toLowerCase());
        for (const endereco of resultado.rejected) recusados.add(String(endereco).toLowerCase());
      }));
      const prazo = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 7000); });
      const resultados = await Promise.race([envios, prazo]);
      const base = { destinatarios: emails.length, aceitos: aceitos.size, recusados: recusados.size };
      let situacao: AvisoCancelamentoMural['situacao'];
      if (!resultados || resultados.some((r) => r.status === 'rejected')) situacao = 'inconclusivo';
      else if (aceitos.size === emails.length) situacao = 'enviado';
      else if (aceitos.size > 0) situacao = 'parcial';
      else situacao = 'falhou';
      return { ...base, situacao };
    } finally {
      if (timer) clearTimeout(timer);
      transporte.close();
    }
  };
}
