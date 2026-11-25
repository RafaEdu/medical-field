import {
  AlertCircle,
  Download,
  Eye,
  FileHeart,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { coreApi, docsApi } from '../services/api';
import type { Atendimento, Prontuario } from '../types/models';
import {
  extractErrorMessage,
  formatDateTime,
  getTriageBadgeClass,
} from '../utils/format';

export function ProntuariosPage() {
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Prontuario | null>(null);
  const [linkedAtendimentos, setLinkedAtendimentos] = useState<Atendimento[]>(
    []
  );
  const [loadingDetails, setLoadingDetails] = useState(false);

  const loadProntuarios = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await coreApi.listProntuarios();
      setProntuarios(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao carregar prontuários.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProntuarios();
  }, [loadProntuarios]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return prontuarios;
    return prontuarios.filter(
      (p) =>
        (p.pessoa_nome ?? '').toLowerCase().includes(q) ||
        (p.pessoa_cpf ?? '').toLowerCase().includes(q) ||
        (p.tipo_sanguineo ?? '').toLowerCase().includes(q) ||
        (p.alergias ?? '').toLowerCase().includes(q)
    );
  }, [prontuarios, search]);

  async function openDetail(prontuario: Prontuario) {
    setSelected(prontuario);
    setLinkedAtendimentos([]);
    setLoadingDetails(true);
    try {
      const list = await coreApi.listAtendimentosByProntuario(prontuario.id);
      setLinkedAtendimentos(list);
    } catch {
      setLinkedAtendimentos([]);
    } finally {
      setLoadingDetails(false);
    }
  }

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-group">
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
              style={{ paddingLeft: 32, minWidth: 260 }}
              placeholder="Buscar paciente, CPF, alergia ou tipo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="badge badge-blue">
            <FileHeart size={13} /> {filtered.length} prontuário(s)
          </span>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadProntuarios}
          disabled={loading}
        >
          <RefreshCw size={15} />
          <span>{loading ? 'Atualizando...' : 'Atualizar Lista'}</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="card">
        {filtered.length === 0 ? (
          <div className="empty-state">
            {loading ? 'Carregando prontuários...' : 'Nenhum prontuário encontrado.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Tipo Sanguíneo</th>
                  <th>Alergias</th>
                  <th>Histórico Clínico</th>
                  <th>Atualizado em</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {item.pessoa_nome ?? '—'}
                      </div>
                      <div className="mono" style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        CPF: {item.pessoa_cpf ?? '—'}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-red">
                        {item.tipo_sanguineo || 'N/I'}
                      </span>
                    </td>
                    <td style={{ maxWidth: 220 }}>
                      {item.alergias ? (
                        <span style={{ color: '#b91c1c', fontWeight: 600 }}>
                          {item.alergias}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b' }}>Nenhuma</span>
                      )}
                    </td>
                    <td style={{ maxWidth: 320, color: '#475569' }}>
                      {item.historico_clinico || '—'}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(item.updated_at)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openDetail(item)}
                      >
                        <Eye size={14} />
                        <span>Detalhar</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Prontuário — {selected.pessoa_nome}</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelected(null)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-box">
                  <div className="detail-label">CPF</div>
                  <div className="detail-value mono">
                    {selected.pessoa_cpf ?? '—'}
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">Tipo Sanguíneo</div>
                  <div className="detail-value">
                    {selected.tipo_sanguineo || 'Não informado'}
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">E-mail de Contato</div>
                  <div className="detail-value">
                    {selected.pessoa_email || 'Não informado'}
                  </div>
                </div>
              </div>

              <div
                className="detail-box"
                style={{
                  marginBottom: 12,
                  background: '#fef2f2',
                  borderColor: '#fecaca',
                }}
              >
                <div className="detail-label" style={{ color: '#b91c1c' }}>
                  Alergias Conhecidas
                </div>
                <div className="detail-value" style={{ color: '#991b1b' }}>
                  {selected.alergias || 'Nenhuma alergia registrada.'}
                </div>
              </div>

              <div className="detail-box" style={{ marginBottom: 18 }}>
                <div className="detail-label">Histórico Clínico</div>
                <div className="detail-value" style={{ fontWeight: 400 }}>
                  {selected.historico_clinico || 'Sem histórico registrado.'}
                </div>
              </div>

              <h4 style={{ margin: '0 0 10px', color: '#0f2c59' }}>
                Atendimentos Vinculados ({linkedAtendimentos.length})
              </h4>

              {loadingDetails ? (
                <div className="empty-state" style={{ padding: 16 }}>
                  Carregando atendimentos...
                </div>
              ) : linkedAtendimentos.length === 0 ? (
                <div className="empty-state" style={{ padding: 16 }}>
                  Nenhum atendimento vinculado a este prontuário.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {linkedAtendimentos.map((at) => (
                    <div
                      key={at.id}
                      className="detail-box"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className={getTriageBadgeClass(at.protocolo_triagem)}>
                            {at.protocolo_triagem}
                          </span>
                          <span className="badge badge-blue">
                            Glasgow {at.escala_glasgow}/15
                          </span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: 6 }}>
                          {formatDateTime(at.data_atendimento)} •{' '}
                          {at.profissional_nome} ({at.profissional_registro})
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-blue btn-sm"
                        onClick={() => docsApi.downloadFichaPdf(at.id)}
                      >
                        <Download size={14} />
                        <span>PDF</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelected(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
