import { Activity, AlertCircle, Lock, Server, UserCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { healthApi } from '../services/api';
import type { ServiceHealth } from '../types/models';
import { extractErrorMessage } from '../utils/format';

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [registro, setRegistro] = useState('CRM-RS12345');
  const [senha, setSenha] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<{
    core: ServiceHealth | null;
    docs: ServiceHealth | null;
    logs: ServiceHealth | null;
  } | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    healthApi.checkAll().then(setHealth).catch(() => setHealth(null));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(registro.trim(), senha);
      navigate('/', { replace: true });
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Falha ao autenticar. Verifique registro e senha.')
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 22,
          }}
        >
          <div className="brand-icon" style={{ width: 44, height: 44 }}>
            <Activity size={24} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', color: '#0f2c59' }}>
              MedicalField
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
              Portal Administrativo • Prontuário de Emergência
            </p>
          </div>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="registro">Registro Profissional (CRM / COREN / ID)</label>
            <input
              id="registro"
              className="input"
              type="text"
              placeholder="Ex: CRM-RS12345"
              value={registro}
              onChange={(e) => setRegistro(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="form-field">
            <label htmlFor="senha">Senha de Acesso</label>
            <input
              id="senha"
              className="input"
              type="password"
              placeholder="Digite sua senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '11px 16px', marginTop: 6 }}
            disabled={loading}
          >
            <Lock size={16} />
            <span>{loading ? 'Autenticando...' : 'Entrar no Portal'}</span>
          </button>
        </form>

        <div style={{ marginTop: 18 }}>
          <div
            style={{
              fontSize: '0.75rem',
              color: '#64748b',
              marginBottom: 6,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <UserCheck size={14} />
            <span>Contas de demonstração (senha padrão: 123456):</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['CRM-RS12345', 'COREN-RS9999', 'SOC-001'].map((reg) => (
              <button
                key={reg}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setRegistro(reg);
                  setSenha('123456');
                }}
              >
                {reg}
              </button>
            ))}
          </div>
        </div>

        <div className="health-strip">
          <div
            style={{
              width: '100%',
              fontSize: '0.72rem',
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <Server size={13} />
            <span>Status das APIs:</span>
          </div>
          <span
            className={
              health?.core?.status === 'online'
                ? 'badge badge-green'
                : 'badge badge-gray'
            }
          >
            Core Java: {health?.core?.status ?? 'verificando'}
          </span>
          <span
            className={
              health?.docs?.status === 'online'
                ? 'badge badge-green'
                : 'badge badge-gray'
            }
          >
            Docs Python: {health?.docs?.status ?? 'verificando'}
          </span>
          <span
            className={
              health?.logs?.status === 'online'
                ? 'badge badge-green'
                : 'badge badge-gray'
            }
          >
            Logs Node: {health?.logs?.status ?? 'verificando'}
          </span>
        </div>
      </div>
    </div>
  );
}
