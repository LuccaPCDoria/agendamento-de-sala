import { Botao } from '../ui/Botao';

interface Props {
  aoCancelar?: () => void;
  salvando?: boolean;
  textoEnviar?: string;
  textoSalvando?: string;
}

export default function FormBotoes({ aoCancelar, salvando, textoEnviar = 'Salvar', textoSalvando = 'Salvando…' }: Props) {
  return (
    <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
      {aoCancelar && <Botao variante="secundario" onClick={aoCancelar} disabled={salvando}>Voltar</Botao>}
      <Botao type="submit" carregando={salvando} textoCarregando={textoSalvando}>{textoEnviar}</Botao>
    </div>
  );
}
