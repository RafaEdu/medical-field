export interface Profissional {
  id: string;
  nome: string;
  registro: string;
  cargo: string;
}

export interface SessionData {
  token: string;
  profissional: Profissional;
  apiBaseUrl: string;
  lastPullAt?: string | null;
  lastPushAt?: string | null;
}

export interface Medicamento {
  id: string;
  nome: string;
  principio_ativo: string;
  dosagem_padrao: string;
  contra_indicacoes?: string | null;
  updated_at: string;
}

export interface Pessoa {
  id: string;
  nome: string;
  cpf: string;
  data_nascimento?: string | null;
  email_contato?: string | null;
  telefone_contato?: string | null;
  updated_at: string;
  synced?: number;
}

export interface Prontuario {
  id: string;
  pessoa_id: string;
  pessoa_nome?: string | null;
  pessoa_cpf?: string | null;
  tipo_sanguineo?: string | null;
  alergias?: string | null;
  historico_clinico?: string | null;
  updated_at: string;
  synced?: number;
}

export interface MedicamentoAplicado {
  medicamento_id?: string;
  nome: string;
  dosagem: string;
  horario?: string;
}

export interface SinaisVitais {
  pressao_arterial?: string;
  frequencia_cardiaca?: number;
  saturacao_o2?: number;
  temperatura?: number;
  frequencia_respiratoria?: number;
  glicemia?: number;
  [key: string]: unknown;
}

export interface Atendimento {
  id: string;
  prontuario_id: string;
  pessoa_id?: string | null;
  pessoa_nome?: string | null;
  profissional_id: string;
  profissional_nome?: string | null;
  profissional_registro?: string | null;
  escala_glasgow: number;
  protocolo_triagem: string;
  sinais_vitais: SinaisVitais;
  medicamentos_aplicados: MedicamentoAplicado[];
  observacoes?: string | null;
  data_atendimento: string;
  updated_at: string;
  synced?: number;
}

export type OutboxEntityType = 'PESSOA' | 'PRONTUARIO' | 'ATENDIMENTO';

export interface SyncOutboxItem {
  id: string;
  entity_type: OutboxEntityType;
  entity_id: string;
  payload: string;
  created_at: string;
  attempts: number;
  last_error?: string | null;
}

export interface OfflineAuditLog {
  id: string;
  data_hora: string;
  ip_cliente: string;
  profissional_id?: string | null;
  metodo_http: string;
  rota: string;
  status_code: number;
  tempo_processamento_ms: number;
  synced: number;
}

export interface NetworkStatus {
  netInfoConnected: boolean;
  isForcedOffline: boolean;
  isOnline: boolean;
  connectionType: string;
}

export interface SyncPushResult {
  pushedEntities: number;
  pushedLogs: number;
  strategy?: string;
  message: string;
}

export interface SyncPullResult {
  medicamentos: number;
  pessoas: number;
  prontuarios: number;
  atendimentos: number;
  serverTime: string;
}
