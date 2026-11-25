export interface Profissional {
  id: string;
  nome: string;
  registro: string;
  cargo: string;
}

export interface LoginResponse {
  token: string;
  tipo: string;
  profissional: Profissional;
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
}

export interface Prontuario {
  id: string;
  pessoa_id: string;
  pessoa_nome?: string | null;
  pessoa_cpf?: string | null;
  pessoa_email?: string | null;
  tipo_sanguineo?: string | null;
  alergias?: string | null;
  historico_clinico?: string | null;
  updated_at: string;
}

export interface MedicamentoAplicado {
  medicamento_id?: string;
  nome?: string;
  dosagem?: string;
  horario?: string;
  observacao?: string;
  [key: string]: unknown;
}

export interface Atendimento {
  id: string;
  prontuario_id: string;
  pessoa_id?: string | null;
  pessoa_nome?: string | null;
  pessoa_cpf?: string | null;
  pessoa_email?: string | null;
  profissional_id: string;
  profissional_nome?: string | null;
  profissional_registro?: string | null;
  escala_glasgow: number;
  nivel_glasgow?: string | null;
  protocolo_triagem: string;
  cor_triagem?: string | null;
  prioridade_triagem?: string | null;
  sinais_vitais: Record<string, unknown>;
  medicamentos_aplicados: MedicamentoAplicado[];
  observacoes?: string | null;
  data_atendimento: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  data_hora: string;
  ip_cliente: string;
  profissional_id?: string | null;
  profissional_nome?: string | null;
  profissional_registro?: string | null;
  metodo_http: string;
  rota: string;
  status_code: number;
  tempo_processamento_ms: number;
  origem: 'ONLINE' | 'OFFLINE';
}

export interface ServiceHealth {
  service: string;
  status: string;
  database?: string;
  smtp_configured?: boolean;
}
