import axios, { AxiosInstance } from 'axios';
import type {
  Atendimento,
  Medicamento,
  OfflineAuditLog,
  Pessoa,
  Profissional,
  Prontuario,
} from '../types/models';

export const DEFAULT_API_BASE_URL = 'http://177.44.248.55/api';

class ApiClientManager {
  private client: AxiosInstance;
  private token: string | null = null;
  private baseUrl: string = DEFAULT_API_BASE_URL;

  constructor() {
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 15000,
    });

    this.client.interceptors.request.use((config) => {
      config.baseURL = this.baseUrl;
      if (this.token) {
        config.headers = config.headers ?? {};
        config.headers.Authorization = `Bearer ${this.token}`;
      }
      return config;
    });
  }

  configure(baseUrl: string, token: string | null): void {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.token = token;
  }

  setToken(token: string | null): void {
    this.token = token;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  async login(
    registro: string,
    senha: string
  ): Promise<{ token: string; tipo: string; profissional: Profissional }> {
    const { data } = await this.client.post('/core/auth/login', {
      registro,
      senha,
    });
    return data;
  }

  async pullAll(): Promise<{
    server_time: string;
    medicamentos: Medicamento[];
    pessoas: Pessoa[];
    prontuarios: Prontuario[];
    atendimentos: Atendimento[];
  }> {
    const { data } = await this.client.get('/core/sync/pull');
    return data;
  }

  async createPessoa(pessoa: Pessoa): Promise<Pessoa> {
    const { data } = await this.client.post<Pessoa>('/core/pessoa', {
      id: pessoa.id,
      nome: pessoa.nome,
      cpf: pessoa.cpf,
      data_nascimento: pessoa.data_nascimento || null,
      email_contato: pessoa.email_contato || null,
      telefone_contato: pessoa.telefone_contato || null,
      updated_at: pessoa.updated_at,
    });
    return data;
  }

  async createProntuario(prontuario: Prontuario): Promise<Prontuario> {
    const { data } = await this.client.post<Prontuario>('/core/prontuario', {
      id: prontuario.id,
      pessoa_id: prontuario.pessoa_id,
      tipo_sanguineo: prontuario.tipo_sanguineo || null,
      alergias: prontuario.alergias || null,
      historico_clinico: prontuario.historico_clinico || null,
      updated_at: prontuario.updated_at,
    });
    return data;
  }

  async createAtendimento(atendimento: Atendimento): Promise<Atendimento> {
    const { data } = await this.client.post<Atendimento>('/core/atendimento', {
      id: atendimento.id,
      prontuario_id: atendimento.prontuario_id,
      profissional_id: atendimento.profissional_id,
      escala_glasgow: atendimento.escala_glasgow,
      protocolo_triagem: atendimento.protocolo_triagem,
      sinais_vitais: atendimento.sinais_vitais,
      medicamentos_aplicados: atendimento.medicamentos_aplicados,
      observacoes: atendimento.observacoes || null,
      data_atendimento: atendimento.data_atendimento,
      updated_at: atendimento.updated_at,
    });
    return data;
  }

  async syncPushBatch(payload: {
    pessoas: Pessoa[];
    prontuarios: Prontuario[];
    atendimentos: Atendimento[];
  }): Promise<{
    estrategia: string;
    sincronizado_em: string;
    pessoas: { recebidos: number; criados: number; atualizados: number };
    prontuarios: { recebidos: number; criados: number; atualizados: number };
    atendimentos: { recebidos: number; criados: number; atualizados: number };
  }> {
    const { data } = await this.client.post('/core/sync', payload);
    return data;
  }

  async pushOfflineLogs(logs: OfflineAuditLog[]): Promise<{
    total_received: number;
    inserted: number;
    ignored_duplicates: number;
  }> {
    const payload = logs.map((l) => ({
      id: l.id,
      data_hora: l.data_hora,
      ip_cliente: l.ip_cliente,
      profissional_id: l.profissional_id,
      metodo_http: l.metodo_http,
      rota: l.rota,
      status_code: l.status_code,
      tempo_processamento_ms: l.tempo_processamento_ms,
    }));
    const { data } = await this.client.post('/logs/log', payload);
    return data;
  }
}

export const apiClient = new ApiClientManager();
