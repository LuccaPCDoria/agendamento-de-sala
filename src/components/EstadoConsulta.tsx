import { CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import { Botao } from '../ui/Botao';

interface Props {
  carregando?: boolean;
  erro?: string | null;
  aoTentar?: () => unknown;
  mensagem: string;
}

export default function EstadoConsulta({ carregando, erro, aoTentar, mensagem }: Props) {
  if (carregando) {
    return (
      <p role="status" className="flex min-h-10 items-center gap-2 text-sm font-medium text-suave">
        <LoaderCircle size={17} className="motion-safe:animate-spin" aria-hidden="true" />
        {mensagem}
      </p>
    );
  }
  if (!erro) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-erro-forte/20 bg-erro-suave p-3 text-sm text-erro-forte">
      <p role="alert" className="flex items-start gap-2">
        <CircleAlert size={17} aria-hidden="true" className="mt-0.5 shrink-0" />
        {erro}
      </p>
      {aoTentar && (
        <Botao variante="secundario" icone={<RefreshCw size={15} aria-hidden="true" />} onClick={() => void aoTentar()}>
          Tentar novamente
        </Botao>
      )}
    </div>
  );
}
