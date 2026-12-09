import { BrowserRouter, Route, Routes, Outlet, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import Layout from './components/Layout';
import RotaProtegida from './components/RotaProtegida';
import Aprovacoes from './pages/Aprovacoes';
import Calendario from './pages/Calendario';
import Login from './pages/Login';
import InicioPublico from './pages/InicioPublico';
import Mural from './pages/Mural';
import Relatorios from './pages/Relatorios';
import Reservas from './pages/Reservas';
import Salas from './pages/Salas';
import Usuarios from './pages/Usuarios';

import GestaoMural from './pages/GestaoMural';

function AreaInicial() {
  const { perfil, carregando } = useAuth();
  if (carregando) return <p role="status" className="p-4 text-suave">Carregando…</p>;
  if (!perfil) return <InicioPublico />;
  if (perfil.papel === 'aluno') return <Navigate to="/mural" replace />;
  return <Layout />;
}

function AreaMural() {
  const { perfil, carregando } = useAuth();
  if (carregando) return <p role="status" className="p-4 text-suave">Carregando…</p>;
  return perfil ? <Layout /> : <Outlet />;
}

function MuralPorPerfil() {
  const { perfil } = useAuth();
  return <Mural key={perfil?.id ?? 'publico'} perfil={perfil ?? undefined} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<AreaMural />}>
            <Route path="/mural" element={<MuralPorPerfil />} />
          </Route>
          <Route path="/" element={<AreaInicial />}>
            <Route index element={<Calendario />} />
          </Route>
          <Route path="/login" element={<Login />} />
          <Route element={<RotaProtegida />}>
            <Route element={<Layout />}>
              <Route path="/reservas" element={<Reservas />} />
              <Route element={<RotaProtegida somenteAdmin />}>
                <Route path="/gestao-mural" element={<GestaoMural />} />
                <Route path="/aprovacoes" element={<Aprovacoes />} />
                <Route path="/salas" element={<Salas />} />
                <Route path="/usuarios" element={<Usuarios />} />
                <Route path="/relatorios" element={<Relatorios />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
