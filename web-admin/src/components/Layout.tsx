import {
  Activity,
  ClipboardList,
  Database,
  FileHeart,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Painel de Controle',
    subtitle: 'Visão geral dos registros clínicos e status das 3 APIs autônomas',
  },
  '/cadastros': {
    title: 'Cadastros de Apoio',
    subtitle: 'Base de medicamentos de emergência e pacientes cadastrados',
  },
  '/prontuarios': {
    title: 'Prontuários Clínicos',
    subtitle: 'Histórico, alergias, tipo sanguíneo e atendimentos por paciente',
  },
  '/atendimentos': {
    title: 'Atendimentos de Emergência',
    subtitle: 'Ocorrências sincronizadas, geração de Ficha PDF e envio por e-mail',
  },
  '/auditoria': {
    title: 'Auditoria LGPD',
    subtitle: 'Trilha de requisições das 3 APIs (Online e logs sincronizados Offline)',
  },
};

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const meta = PAGE_TITLES[location.pathname] ?? {
    title: 'MedicalField Admin',
    subtitle: 'Prontuário Médico de Emergência',
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Activity size={20} />
          </div>
          <div>
            <div className="brand-title">MedicalField</div>
            <div className="brand-sub">Portal Administrativo</div>
          </div>
        </div>

        <nav className="nav-list">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <LayoutDashboard size={18} />
            <span>Visão Geral</span>
          </NavLink>
          <NavLink
            to="/cadastros"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <Database size={18} />
            <span>Cadastros</span>
          </NavLink>
          <NavLink
            to="/prontuarios"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <FileHeart size={18} />
            <span>Prontuários</span>
          </NavLink>
          <NavLink
            to="/atendimentos"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <ClipboardList size={18} />
            <span>Atendimentos</span>
          </NavLink>
          <NavLink
            to="/auditoria"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <ShieldCheck size={18} />
            <span>Auditoria LGPD</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          {user && (
            <div className="user-pill">
              <div className="user-pill-name">{user.nome}</div>
              <div className="user-pill-meta">
                {user.registro} • {user.cargo}
              </div>
            </div>
          )}
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={logout}
          >
            <LogOut size={16} />
            <span>Sair do Portal</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <h1 className="topbar-title">{meta.title}</h1>
            <div className="topbar-sub">{meta.subtitle}</div>
          </div>
          <span className="badge badge-blue">UNIVATES • Offline-First EHR</span>
        </header>

        <main className="content-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
