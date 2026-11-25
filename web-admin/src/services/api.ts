import axios from 'axios';
import type {
  Atendimento,
  AuditLog,
  LoginResponse,
  Medicamento,
  Pessoa,
  Prontuario,
  ServiceHealth,
} from '../types/models';

const STORAGE_TOKEN_KEY = 'medicalfield_token';
const STORAGE_USER_KEY = 'medicalfield_user';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? 'http://177.44.248.55/api' : '/api');

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_TOKEN_KEY);
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url: string = error?.config?.url ?? '';
    if (status === 401 && !url.includes('/core/auth/login')) {
      localStorage.removeItem(STORAGE_TOKEN_KEY);
      localStorage.removeItem(STORAGE_USER_KEY);
      window.dispatchEvent(new CustomEvent('medicalfield:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  async login(registro: string, senha: string): Promise<LoginResponse> {
    const { data } = await api.post<LoginResponse>('/core/auth/login', {
      registro,
      senha,
    });
    return data;
  },
};

export const coreApi = {
  async listMedicamentos(): Promise<Medicamento[]> {
    const { data } = await api.get<Medicamento[]>('/core/medicamento');
    return data;
  },
  async createMedicamento(
    payload: Omit<Medicamento, 'id' | 'updated_at'>
  ): Promise<Medicamento> {
    const { data } = await api.post<Medicamento>('/core/medicamento', payload);
    return data;
  },
  async listPessoas(): Promise<Pessoa[]> {
    const { data } = await api.get<Pessoa[]>('/core/pessoa');
    return data;
  },
  async listProntuarios(): Promise<Prontuario[]> {
    const { data } = await api.get<Prontuario[]>('/core/prontuario');
    return data;
  },
  async listAtendimentos(): Promise<Atendimento[]> {
    const { data } = await api.get<Atendimento[]>('/core/atendimento');
    return data;
  },
  async listAtendimentosByProntuario(
    prontuarioId: string
  ): Promise<Atendimento[]> {
    const { data } = await api.get<Atendimento[]>(
      `/core/atendimento/prontuario/${prontuarioId}`
    );
    return data;
  },
};

export const docsApi = {
  async downloadFichaPdf(atendimentoId: string): Promise<void> {
    const response = await api.get(`/docs/atendimento/${atendimentoId}/pdf`, {
      responseType: 'blob',
    });

    const contentDisposition: string =
      response.headers['content-disposition'] ?? '';
    const match = contentDisposition.match(/filename="?([^"]+)"?/i);
    const filename =
      match?.[1] ?? `ficha-atendimento-${atendimentoId.slice(0, 8)}.pdf`;

    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async enviarFichaEmail(
    atendimentoId: string,
    emailDestino?: string
  ): Promise<{
    status: string;
    email_destino: string;
    filename: string;
    sent_at: string;
  }> {
    const { data } = await api.post(`/docs/atendimento/${atendimentoId}/email`, {
      email_destino: emailDestino?.trim() || undefined,
    });
    return data;
  },
};

export const logsApi = {
  async listLogs(params?: {
    origem?: 'ONLINE' | 'OFFLINE';
    metodo_http?: string;
    rota?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ rows: AuditLog[]; total: number }> {
    const response = await api.get<AuditLog[]>('/logs/log', { params });
    const totalHeader = Number(response.headers['x-total-count']);
    return {
      rows: response.data,
      total: Number.isFinite(totalHeader) ? totalHeader : response.data.length,
    };
  },
};

export const healthApi = {
  async checkAll(): Promise<{
    core: ServiceHealth | null;
    docs: ServiceHealth | null;
    logs: ServiceHealth | null;
  }> {
    const safeGet = async (path: string): Promise<ServiceHealth | null> => {
      try {
        const { data } = await api.get<ServiceHealth>(path, { timeout: 6000 });
        return data;
      } catch {
        return null;
      }
    };

    const [core, docs, logs] = await Promise.all([
      safeGet('/core/health'),
      safeGet('/docs/health'),
      safeGet('/logs/health'),
    ]);

    return { core, docs, logs };
  },
};

export { STORAGE_TOKEN_KEY, STORAGE_USER_KEY };
