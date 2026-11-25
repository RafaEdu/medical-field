import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  Mail,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { coreApi, docsApi } from '../services/api';
import type { Atendimento } from '../types/models';
import {
  extractErrorMessage,
  formatDateTime,
  getTriageBadgeClass,
} from '../utils/format';

export function AtendimentosPage() {
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [detailTarget, setDetailTarget] = useState<Atendimento | null>(null);

  const [emailTarget, setEmailTarget] = useState<Atendimento | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const loadAtendimentos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await coreApi.listAtendimentos();
      setAtendimentos(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao carregar atendimentos.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAtendimentos();
  }, [loadAtendimentos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return atendimentos;
    return atendimentos.filter(
      (a) =>
        (a.pessoa_nome ?? '').toLowerCase().includes(q) ||
        (a.pessoa_cpf ?? '').toLowerCase().includes(q) ||
        (a.protocolo_triagem ?? '').toLowerCase().includes(q) ||
        (a.profissional_nome ?? '').toLowerCase().includes(q) ||
        (a.profissional_registro ?? '').toLowerCase().includes(q)
    );
  }, [atendimentos, search]);

  async function handleDownloadPdf(atendimento: Atendimento) {
    setError(null);
    setSuccess(null);
    setDownloadingId(atendimento.id);
    try {
      await docsApi.downloadFichaPdf(atendimento.id);
      setSuccess(
        `Ficha PDF de ${atendimento.pessoa_nome ?? atendimento.id} baixada com sucesso.`
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Falha ao baixar a Ficha PDF.'));
    } finally {
      setDownloadingId(null);
    }
  }

  function openEmailModal(atendimento: Atendimento) {
    setEmailTarget(atendimento);
    setEmailInput(atendimento.pessoa_email ?? '');
    setError(null);
    setSuccess(null);
  }

  async function handleSendEmail(e: FormEvent) {
    e.preventDefault();
    if (!emailTarget) return;
    setSendingEmail(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await docsApi.enviarFichaEmail(emailTarget.id, emailInput);
      setSuccess(
        `Ficha "${res.filename}" enviada com sucesso para ${res.email_destino}!`
      );
      setEmailTarget(null);
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao enviar Ficha por e-mail.'));
    } finally {
      setSendingEmail(false);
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
              style={{ paddingLeft: 32, minWidth: 270 }}
              placeholder="Buscar paciente, triagem ou profissional..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="badge badge-blue">
            <ClipboardList size={13} /> {filtered.length} atendimento(s)
          </span>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadAtendimentos}
          disabled={loading}
        >
          <RefreshCw size={15} />
          <span>{loading ? 'Atualizando...' : 'Atualizar Atendimentos'}</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <CheckCircle2 size={17} />
          <span>{success}</span>
        </div>
      )}

      <div className="card">
        {filtered.length === 0 ? (
          <div className="empty-state">
            {loading
              ? 'Carregando atendimentos...'
              : 'Nenhum atendimento registrado.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Paciente</th>
                  <th>Protocolo Triagem</th>
                  <th>Glasgow</th>
                  <th>Profissional</th>
                  <th>Ações (Ficha Clínica)</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(item.data_atendimento)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {item.pessoa_nome ?? '—'}
                      </div>
                      <div className="mono" style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {item.pessoa_cpf ?? '—'}
                      </div>
                    </td>
                    <td>
                      <span className={getTriageBadgeClass(item.protocolo_triagem)}>
                        {item.protocolo_triagem}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>
                        {item.escala_glasgow} / 15
                      </div>
                      <div style={{ fontSize: '0.73rem', color: '#64748b' }}>
                        {item.nivel_glasgow ?? ''}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>
                        {item.profissional_nome ?? '—'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {item.profissional_registro ?? ''}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setDetailTarget(item)}
                        >
                          <Eye size={14} />
                          <span>Detalhes</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-blue btn-sm"
                          disabled={downloadingId === item.id}
                          onClick={() => handleDownloadPdf(item)}
                        >
                          <Download size={14} />
                          <span>
                            {downloadingId === item.id ? 'Gerando...' : 'Baixar PDF'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-emerald btn-sm"
                          onClick={() => openEmailModal(item)}
                        >
                          <Mail size={14} />
                          <span>Enviar E-mail</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalhes Clínicos */}
      {detailTarget && (
        <div className="modal-backdrop" onClick={() => setDetailTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Detalhes do Atendimento</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setDetailTarget(null)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-box">
                  <div className="detail-label">Paciente</div>
                  <div className="detail-value">
                    {detailTarget.pessoa_nome ?? '—'}
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">Triagem</div>
                  <div className="detail-value">
                    <span className={getTriageBadgeClass(detailTarget.protocolo_triagem)}>
                      {detailTarget.protocolo_triagem}
                    </span>
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">Escala de Glasgow</div>
                  <div className="detail-value">
                    {detailTarget.escala_glasgow}/15 ({detailTarget.nivel_glasgow})
                  </div>
                </div>
                <div className="detail-box">
                  <div className="detail-label">Profissional</div>
                  <div className="detail-value">
                    {detailTarget.profissional_nome} ({detailTarget.profissional_registro})
                  </div>
                </div>
              </div>

              <h4 style={{ margin: '10px 0 8px', color: '#0f2c59' }}>
                Sinais Vitais
              </h4>
              <div className="detail-grid">
                {Object.keys(detailTarget.sinais_vitais ?? {}).length === 0 ? (
                  <div className="detail-box">Nenhum sinal vital informado.</div>
                ) : (
                  Object.entries(detailTarget.sinais_vitais).map(([k, v]) => (
                    <div key={k} className="detail-box">
                      <div className="detail-label">{k.replace(/_/g, ' ')}</div>
                      <div className="detail-value">{String(v)}</div>
                    </div>
                  ))
                )}
              </div>

              <h4 style={{ margin: '10px 0 8px', color: '#0f2c59' }}>
                Medicamentos Administrados
              </h4>
              {(detailTarget.medicamentos_aplicados ?? []).length === 0 ? (
                <div className="detail-box" style={{ marginBottom: 14 }}>
                  Nenhum medicamento aplicado.
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  {detailTarget.medicamentos_aplicados.map((med, idx) => (
                    <div key={idx} className="detail-box">
                      <strong>{med.nome ?? 'Medicamento'}</strong>
                      {med.dosagem ? ` — ${med.dosagem}` : ''}
                      {med.observacao ? ` (${med.observacao})` : ''}
                    </div>
                  ))}
                </div>
              )}

              <h4 style={{ margin: '10px 0 8px', color: '#0f2c59' }}>
                Observações Clínicas
              </h4>
              <div className="detail-box">
                <div className="detail-value" style={{ fontWeight: 400 }}>
                  {detailTarget.observacoes || 'Sem observações registradas.'}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-blue"
                onClick={() => handleDownloadPdf(detailTarget)}
              >
                <Download size={15} />
                <span>Baixar Ficha PDF</span>
              </button>
              <button
                type="button"
                className="btn btn-emerald"
                onClick={() => {
                  const target = detailTarget;
                  setDetailTarget(null);
                  openEmailModal(target);
                }}
              >
                <Mail size={15} />
                <span>Enviar por E-mail</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDetailTarget(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Envio de E-mail */}
      {emailTarget && (
        <div className="modal-backdrop" onClick={() => setEmailTarget(null)}>
          <div
            className="modal"
            style={{ maxWidth: 480 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Enviar Ficha de Atendimento por E-mail</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEmailTarget(null)}
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSendEmail}>
              <div className="modal-body">
                <p style={{ marginTop: 0, fontSize: '0.88rem', color: '#475569' }}>
                  A API Python (<code>FichaAtendimentoFacade</code>) vai gerar o
                  PDF atualizado do atendimento de{' '}
                  <strong>{emailTarget.pessoa_nome}</strong> e enviar como anexo.
                </p>

                <div className="form-field">
                  <label htmlFor="email-destino">E-mail de Destino *</label>
                  <input
                    id="email-destino"
                    className="input"
                    type="email"
                    required
                    placeholder="destinatario@exemplo.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEmailTarget(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-emerald"
                  disabled={sendingEmail}
                >
                  <Send size={15} />
                  <span>{sendingEmail ? 'Enviando...' : 'Enviar Ficha PDF'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
