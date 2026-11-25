import {
  AlertCircle,
  ClipboardList,
  FileHeart,
  Pill,
  RefreshCw,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { coreApi, healthApi, logsApi } from '../services/api';
import type { Atendimento, ServiceHealth } from '../types/models';
import {
  extractErrorMessage,
  formatDateTime,
  getTriageBadgeClass,
} from '../utils/format';

export function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({
    medicamentos: 0,
    pessoas: 0,
    prontuarios: 0,
    atendimentos: 0,
    logs: 0,
  });
  const [recentAtendimentos, setRecentAtendimentos] = useState<Atendimento[]>([]);
  const [health, setHealth] = useState<{
    core: ServiceHealth | null;
    docs: ServiceHealth | null;
    logs: ServiceHealth | null;
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meds, pessoas, prontuarios, atendimentos, logsRes, healthRes] =
        await Promise.all([
          coreApi.listMedicamentos(),
          coreApi.listPessoas(),
          coreApi.listProntuarios(),
          coreApi.listAtendimentos(),
          logsApi.listLogs({ limit: 5 }),
          healthApi.checkAll(),
        ]);

      setCounts({
        medicamentos: meds.length,
        pessoas: pessoas.length,
        prontuarios: prontuarios.length,
        atendimentos: atendimentos.length,
        logs: logsRes.total,
      });
      setRecentAtendimentos(atendimentos.slice(0, 5));
      setHealth(healthRes);
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao carregar dados do painel.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-group">
          <span className="badge badge-green">
            <Server size={12} /> Core Java:{' '}
            {health?.core?.status ?? (loading ? '...' : 'offline')}
          </span>
          <span className="badge badge-green">
            <Server size={12} /> Docs Python:{' '}
            {health?.docs?.status ?? (loading ? '...' : 'offline')}
            {health?.docs?.smtp_configured ? ' (SMTP OK)' : ''}
          </span>
          <span className="badge badge-green">
            <Server size={12} /> Logs Node:{' '}
            {health?.logs?.status ?? (loading ? '...' : 'offline')}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadDashboard}
          disabled={loading}
        >
          <RefreshCw size={15} />
          <span>{loading ? 'Atualizando...' : 'Atualizar Painel'}</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="kpi-grid">
        <Link to="/atendimentos" className="kpi-card">
          <div>
            <div className="kpi-label">Atendimentos</div>
            <div className="kpi-value">{counts.atendimentos}</div>
          </div>
          <div className="kpi-icon">
            <ClipboardList size={22} />
          </div>
        </Link>

        <Link to="/prontuarios" className="kpi-card">
          <div>
            <div className="kpi-label">Prontuários</div>
            <div className="kpi-value">{counts.prontuarios}</div>
          </div>
          <div className="kpi-icon">
            <FileHeart size={22} />
          </div>
        </Link>

        <Link to="/cadastros" className="kpi-card">
          <div>
            <div className="kpi-label">Pacientes</div>
            <div className="kpi-value">{counts.pessoas}</div>
          </div>
          <div className="kpi-icon">
            <Users size={22} />
          </div>
        </Link>

        <Link to="/cadastros" className="kpi-card">
          <div>
            <div className="kpi-label">Medicamentos</div>
            <div className="kpi-value">{counts.medicamentos}</div>
          </div>
          <div className="kpi-icon">
            <Pill size={22} />
          </div>
        </Link>

        <Link to="/auditoria" className="kpi-card">
          <div>
            <div className="kpi-label">Logs LGPD</div>
            <div className="kpi-value">{counts.logs}</div>
          </div>
          <div className="kpi-icon">
            <ShieldCheck size={22} />
          </div>
        </Link>
      </div>

      <div className="card">
        <div className="toolbar" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.02rem', color: '#0f2c59' }}>
            Últimos Atendimentos Registrados
          </h2>
          <Link to="/atendimentos" className="btn btn-secondary btn-sm">
            Ver todos os atendimentos
          </Link>
        </div>

        {recentAtendimentos.length === 0 ? (
          <div className="empty-state">
            {loading ? 'Carregando atendimentos...' : 'Nenhum atendimento registrado.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Paciente</th>
                  <th>Triagem</th>
                  <th>Glasgow</th>
                  <th>Profissional</th>
                </tr>
              </thead>
              <tbody>
                {recentAtendimentos.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDateTime(item.data_atendimento)}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {item.pessoa_nome ?? '—'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                        {item.pessoa_cpf ?? ''}
                      </div>
                    </td>
                    <td>
                      <span className={getTriageBadgeClass(item.protocolo_triagem)}>
                        {item.protocolo_triagem}
                      </span>
                    </td>
                    <td>
                      <strong>{item.escala_glasgow}/15</strong>
                    </td>
                    <td>
                      {item.profissional_nome ?? '—'}{' '}
                      <span style={{ color: '#64748b', fontSize: '0.78rem' }}>
                        ({item.profissional_registro})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
