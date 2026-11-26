import {
  AlertCircle,
  RefreshCw,
  Search,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { logsApi } from '../services/api';
import type { AuditLog } from '../types/models';
import {
  extractErrorMessage,
  formatDateTime,
  getStatusBadgeClass,
} from '../utils/format';

export function AuditoriaPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [origem, setOrigem] = useState<'' | 'ONLINE' | 'OFFLINE'>('');
  const [rotaFilter, setRotaFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await logsApi.listLogs({
        origem: origem || undefined,
        rota: rotaFilter.trim() || undefined,
        limit: 150,
      });
      setLogs(res.rows);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao carregar registros.'));
    } finally {
      setLoading(false);
    }
  }, [origem, rotaFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-group">
          <select
            className="select"
            value={origem}
            onChange={(e) =>
              setOrigem(e.target.value as '' | 'ONLINE' | 'OFFLINE')
            }
          >
            <option value="">Todas as origens</option>
            <option value="ONLINE">Online</option>
            <option value="OFFLINE">Offline</option>
          </select>

          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#64748b',
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32, minWidth: 220 }}
              placeholder="Filtrar rota..."
              value={rotaFilter}
              onChange={(e) => setRotaFilter(e.target.value)}
            />
          </div>

          <span className="badge badge-gray">{total} registros</span>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadLogs}
          disabled={loading}
        >
          <RefreshCw size={15} />
          <span>{loading ? 'Atualizando...' : 'Atualizar'}</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="card">
        {logs.length === 0 ? (
          <div className="empty-state">
            {loading ? 'Carregando...' : 'Nenhum registro encontrado.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Origem</th>
                  <th>Método</th>
                  <th>Rota</th>
                  <th>Status</th>
                  <th>Tempo</th>
                  <th>IP</th>
                  <th>Profissional</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(log.data_hora)}
                    </td>
                    <td>
                      {log.origem === 'OFFLINE' ? (
                        <span className="badge badge-purple">
                          <WifiOff size={12} /> OFFLINE
                        </span>
                      ) : (
                        <span className="badge badge-green">
                          <Wifi size={12} /> ONLINE
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-gray">{log.metodo_http}</span>
                    </td>
                    <td className="mono" style={{ maxWidth: 340, wordBreak: 'break-all' }}>
                      {log.rota}
                    </td>
                    <td>
                      <span className={getStatusBadgeClass(log.status_code)}>
                        {log.status_code}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {log.tempo_processamento_ms} ms
                    </td>
                    <td className="mono">{log.ip_cliente}</td>
                    <td>
                      {log.profissional_nome ? (
                        <div>
                          <div style={{ fontWeight: 500 }}>
                            {log.profissional_nome}
                          </div>
                          <div style={{ fontSize: '0.73rem', color: '#64748b' }}>
                            {log.profissional_registro}
                          </div>
                        </div>
                      ) : log.profissional_id ? (
                        <span className="mono" style={{ fontSize: '0.74rem' }}>
                          {log.profissional_id.slice(0, 8)}...
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>—</span>
                      )}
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
