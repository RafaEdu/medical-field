export type AuditOrigin = "ONLINE" | "OFFLINE";

export interface AuthUser {
  profissionalId: string | null;
  registro?: string;
  nome?: string;
  cargo?: string;
}

export interface AuditLogInput {
  id?: string | null;
  data_hora?: string | Date | null;
  ip_cliente: string;
  profissional_id?: string | null;
  metodo_http: string;
  rota: string;
  status_code: number;
  tempo_processamento_ms: number;
  origem: AuditOrigin;
}

export interface AuditLogRecord {
  id: string;
  data_hora: string;
  ip_cliente: string;
  profissional_id: string | null;
  profissional_nome?: string | null;
  profissional_registro?: string | null;
  metodo_http: string;
  rota: string;
  status_code: number;
  tempo_processamento_ms: number;
  origem: AuditOrigin;
}

export interface AuditLogFilter {
  origem?: AuditOrigin;
  profissionalId?: string;
  metodoHttp?: string;
  rota?: string;
  limit: number;
  offset: number;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthUser;
    requestStartNs?: bigint;
    clientIp?: string;
  }
}
