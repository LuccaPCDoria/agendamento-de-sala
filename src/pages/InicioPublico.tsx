import { CalendarDays, LogIn } from 'lucide-react';
import { Link } from 'react-router-dom';
import fotoCampus from '../assets/uniesp-campus.webp';
import { BotaoTema } from '../ui/BotaoTema';
import { Cartao } from '../ui/Cartao';
import { Logo } from '../ui/Logo';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaria focus-visible:ring-offset-2 focus-visible:ring-offset-superficie';

export default function InicioPublico() {
  return (
    <main className="flex min-h-screen flex-col bg-fundo">
      <header className="border-b bg-superficie">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <Logo comNome />
          <BotaoTema />
        </div>
      </header>

      <section className="relative isolate flex flex-1 items-center overflow-hidden bg-[#10302c]">
        <img src={fotoCampus} alt="" fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#10302c] via-[#10302c]/85 to-[#10302c]/35" aria-hidden="true" />

        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1.3fr_1fr] md:px-6 md:py-24">
          <div className="max-w-xl text-white">
            <p className="mb-4 text-sm font-bold uppercase tracking-widest text-[#e6f4f1]">UNIESP Centro Universitário</p>
            <h1 className="font-titulo text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">Agendamento de Salas</h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[#e6f4f1] md:text-lg">
              Consulte os horários de aula, encontre sua sala e acesse sua agenda acadêmica.
            </p>
          </div>

          <Cartao className="w-full max-w-lg p-4 sm:p-6 md:justify-self-end">
            <nav aria-label="Acesso ao sistema" className="grid gap-3">
              <Link to="/mural" className={`flex items-start gap-4 rounded-xl bg-primaria-botao p-4 text-primaria-botao-texto hover:opacity-90 ${foco}`}>
                <CalendarDays className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="block font-bold">Ver mural</span>
                  <span className="mt-1 block text-sm">Consulte horários e salas por curso, período e turno, sem login.</span>
                </span>
              </Link>
              <Link to="/login" className={`flex items-start gap-4 rounded-xl border border-borda-campo p-4 text-texto hover:bg-superficie-2 ${foco}`}>
                <LogIn className="mt-0.5 h-5 w-5 shrink-0 text-primaria-forte" aria-hidden="true" />
                <span>
                  <span className="block font-bold">Entrar</span>
                  <span className="mt-1 block text-sm text-suave">Acesse sua agenda com a conta cadastrada.</span>
                </span>
              </Link>
            </nav>
          </Cartao>
        </div>
      </section>

      <footer className="border-t bg-superficie px-4 py-3 text-sm text-suave">
        <p className="mx-auto max-w-6xl md:px-2">Campus UNIESP, Cabedelo · Grande João Pessoa, PB</p>
      </footer>
    </main>
  );
}
