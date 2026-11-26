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

const PAGE_TITLES: Record<string, string> = {
  '/': 'Início',
  '/cadastros': 'Cadastros',
  '/prontuarios': 'Prontuários',
  '/atendimentos': 'Atendimentos',
  '/auditoria': 'Auditoria',
};

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const title = PAGE_TITLES[location.pathname] ?? 'MedicalField';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Activity size={20} />
          </div>
          <div className="brand-title">MedicalField</div>
        </div>

        <nav className="nav-list">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <LayoutDashboard size={18} />
            <span>Início</span>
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
            <span>Auditoria</span>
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
            <span>Sair</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <h1 className="topbar-title">{title}</h1>
        </header>

        <main className="content-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
