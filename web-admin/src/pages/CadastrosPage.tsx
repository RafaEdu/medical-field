import {
  AlertCircle,
  CheckCircle2,
  Pill,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { coreApi } from '../services/api';
import type { Medicamento, Pessoa } from '../types/models';
import {
  extractErrorMessage,
  formatDateOnly,
  formatDateTime,
} from '../utils/format';

export function CadastrosPage() {
  const [tab, setTab] = useState<'medicamentos' | 'pessoas'>('medicamentos');
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showNewMed, setShowNewMed] = useState(false);
  const [savingMed, setSavingMed] = useState(false);
  const [medForm, setMedForm] = useState({
    nome: '',
    principio_ativo: '',
    dosagem_padrao: '',
    contra_indicacoes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [medsData, pessoasData] = await Promise.all([
        coreApi.listMedicamentos(),
        coreApi.listPessoas(),
      ]);
      setMedicamentos(medsData);
      setPessoas(pessoasData);
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao carregar cadastros de apoio.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredMeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return medicamentos;
    return medicamentos.filter(
      (m) =>
        m.nome.toLowerCase().includes(q) ||
        m.principio_ativo.toLowerCase().includes(q) ||
        m.dosagem_padrao.toLowerCase().includes(q)
    );
  }, [medicamentos, search]);

  const filteredPessoas = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pessoas;
    return pessoas.filter(
      (p) =>
        p.nome.toLowerCase().includes(q) ||
        p.cpf.toLowerCase().includes(q) ||
        (p.email_contato ?? '').toLowerCase().includes(q)
    );
  }, [pessoas, search]);

  async function handleCreateMed(e: FormEvent) {
    e.preventDefault();
    setSavingMed(true);
    setError(null);
    setSuccess(null);
    try {
      await coreApi.createMedicamento({
        nome: medForm.nome.trim(),
        principio_ativo: medForm.principio_ativo.trim(),
        dosagem_padrao: medForm.dosagem_padrao.trim(),
        contra_indicacoes: medForm.contra_indicacoes.trim() || null,
      });
      setMedForm({
        nome: '',
        principio_ativo: '',
        dosagem_padrao: '',
        contra_indicacoes: '',
      });
      setShowNewMed(false);
      setSuccess('Medicamento cadastrado com sucesso.');
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível cadastrar o medicamento.'));
    } finally {
      setSavingMed(false);
    }
  }

  return (
    <div>
      <div className="toolbar">
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn${tab === 'medicamentos' ? ' active' : ''}`}
            onClick={() => setTab('medicamentos')}
          >
            <Pill size={16} />
            <span>Medicamentos ({medicamentos.length})</span>
          </button>
          <button
            type="button"
            className={`tab-btn${tab === 'pessoas' ? ' active' : ''}`}
            onClick={() => setTab('pessoas')}
          >
            <Users size={16} />
            <span>Pessoas / Pacientes ({pessoas.length})</span>
          </button>
        </div>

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
              style={{ paddingLeft: 32, minWidth: 230 }}
              placeholder={
                tab === 'medicamentos'
                  ? 'Buscar medicamento ou princípio...'
                  : 'Buscar nome, CPF ou e-mail...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {tab === 'medicamentos' && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowNewMed(true)}
            >
              <Plus size={15} />
              <span>Novo Medicamento</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? 'Atualizando...' : 'Atualizar'}</span>
          </button>
        </div>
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
        {tab === 'medicamentos' ? (
          filteredMeds.length === 0 ? (
            <div className="empty-state">
              {loading ? 'Carregando medicamentos...' : 'Nenhum medicamento encontrado.'}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Medicamento</th>
                    <th>Princípio Ativo</th>
                    <th>Dosagem Padrão</th>
                    <th>Contraindicações</th>
                    <th>Atualizado em</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMeds.map((med) => (
                    <tr key={med.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{med.nome}</div>
                        <div className="mono" style={{ color: '#64748b', fontSize: '0.72rem' }}>
                          {med.id}
                        </div>
                      </td>
                      <td>{med.principio_ativo}</td>
                      <td>{med.dosagem_padrao}</td>
                      <td style={{ maxWidth: 340, color: '#475569' }}>
                        {med.contra_indicacoes || '—'}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatDateTime(med.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredPessoas.length === 0 ? (
          <div className="empty-state">
            {loading ? 'Carregando pacientes...' : 'Nenhuma pessoa encontrada.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>CPF</th>
                  <th>Nascimento</th>
                  <th>E-mail</th>
                  <th>Telefone</th>
                  <th>Atualizado em</th>
                </tr>
              </thead>
              <tbody>
                {filteredPessoas.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.nome}</div>
                      <div className="mono" style={{ color: '#64748b', fontSize: '0.72rem' }}>
                        {p.id}
                      </div>
                    </td>
                    <td className="mono">{p.cpf}</td>
                    <td>{formatDateOnly(p.data_nascimento)}</td>
                    <td>{p.email_contato || '—'}</td>
                    <td>{p.telefone_contato || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(p.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showNewMed && (
        <div className="modal-backdrop" onClick={() => setShowNewMed(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Cadastrar Novo Medicamento</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowNewMed(false)}
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleCreateMed}>
              <div className="modal-body">
                <div className="form-field">
                  <label>Nome Comercial / Apresentação *</label>
                  <input
                    className="input"
                    required
                    placeholder="Ex: Ondansetrona 4mg/2mL"
                    value={medForm.nome}
                    onChange={(e) =>
                      setMedForm((f) => ({ ...f, nome: e.target.value }))
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Princípio Ativo *</label>
                  <input
                    className="input"
                    required
                    placeholder="Ex: Cloridrato de Ondansetrona"
                    value={medForm.principio_ativo}
                    onChange={(e) =>
                      setMedForm((f) => ({
                        ...f,
                        principio_ativo: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Dosagem Padrão *</label>
                  <input
                    className="input"
                    required
                    placeholder="Ex: 4 mg IV lento"
                    value={medForm.dosagem_padrao}
                    onChange={(e) =>
                      setMedForm((f) => ({
                        ...f,
                        dosagem_padrao: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Contraindicações</label>
                  <textarea
                    className="input"
                    rows={3}
                    placeholder="Observações clínicas e contraindicações..."
                    value={medForm.contra_indicacoes}
                    onChange={(e) =>
                      setMedForm((f) => ({
                        ...f,
                        contra_indicacoes: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowNewMed(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingMed}
                >
                  {savingMed ? 'Salvando...' : 'Salvar Medicamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
