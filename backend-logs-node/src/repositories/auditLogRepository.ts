import { pool } from "../db/pool";
import {
  AuditLogFilter,
  AuditLogInput,
  AuditLogRecord,
} from "../types/audit";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * [PADRÃO DE PROJETO: REPOSITORY PATTERN — API Logs Node.js]
 * - O que faz: Isola comandos SQL (`pg`) de inserção unitária, inserção em lote transacional
 *   (`BEGIN`/`COMMIT` com `ON CONFLICT DO NOTHING`) e listagem paginada em `audit_logs`.
 * - Onde é acionado no projeto:
 *   • Interno: `chain.ts` (`onResponse` -> `insertSingle`) e `logRoutes.ts` (`POST /log` -> `insertOfflineBatch`, `GET /log` -> `findAll`).
 *   • Outro lado (Clientes):
 *     - Mobile: `SyncOutboxManager.ts` (`drainOutboxAndLogs` -> `apiClient.pushOfflineLogs`) envia os logs gerados offline.
 *     - Portal Web: `AuditoriaPage.tsx` (`web-admin/src/services/api.ts` -> `logsApi.listLogs`) consulta a trilha completa.
 */
export class AuditLogRepository {
  async insertSingle(entry: AuditLogInput): Promise<AuditLogRecord | null> {
    const id = isValidUuid(entry.id) ? entry.id.trim() : null;
    const profissionalId = isValidUuid(entry.profissional_id)
      ? entry.profissional_id.trim()
      : null;
    const dataHora = entry.data_hora ? new Date(entry.data_hora) : new Date();
    const validDate = Number.isNaN(dataHora.getTime()) ? new Date() : dataHora;

    const query = id
      ? `
        INSERT INTO audit_logs (
          id, data_hora, ip_cliente, profissional_id,
          metodo_http, rota, status_code, tempo_processamento_ms, origem
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (id) DO NOTHING
        RETURNING
          id, data_hora, ip_cliente, profissional_id,
          metodo_http, rota, status_code, tempo_processamento_ms, origem
      `
      : `
        INSERT INTO audit_logs (
          data_hora, ip_cliente, profissional_id,
          metodo_http, rota, status_code, tempo_processamento_ms, origem
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING
          id, data_hora, ip_cliente, profissional_id,
          metodo_http, rota, status_code, tempo_processamento_ms, origem
      `;

    const params = id
      ? [
          id,
          validDate,
          entry.ip_cliente,
          profissionalId,
          entry.metodo_http,
          entry.rota,
          entry.status_code,
          entry.tempo_processamento_ms,
          entry.origem,
        ]
      : [
          validDate,
          entry.ip_cliente,
          profissionalId,
          entry.metodo_http,
          entry.rota,
          entry.status_code,
          entry.tempo_processamento_ms,
          entry.origem,
        ];

    const result = await pool.query<AuditLogRecord>(query, params);
    return result.rows[0] ?? null;
  }

  async insertOfflineBatch(
    entries: AuditLogInput[]
  ): Promise<{ inserted: AuditLogRecord[]; ignoredCount: number }> {
    const client = await pool.connect();
    const inserted: AuditLogRecord[] = [];
    let ignoredCount = 0;

    try {
      await client.query("BEGIN");

      for (const entry of entries) {
        const id = isValidUuid(entry.id) ? entry.id.trim() : null;
        const profissionalId = isValidUuid(entry.profissional_id)
          ? entry.profissional_id.trim()
          : null;
        const parsedDate = entry.data_hora
          ? new Date(entry.data_hora)
          : new Date();
        const validDate = Number.isNaN(parsedDate.getTime())
          ? new Date()
          : parsedDate;

        const query = id
          ? `
            INSERT INTO audit_logs (
              id, data_hora, ip_cliente, profissional_id,
              metodo_http, rota, status_code, tempo_processamento_ms, origem
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'OFFLINE')
            ON CONFLICT (id) DO NOTHING
            RETURNING
              id, data_hora, ip_cliente, profissional_id,
              metodo_http, rota, status_code, tempo_processamento_ms, origem
          `
          : `
            INSERT INTO audit_logs (
              data_hora, ip_cliente, profissional_id,
              metodo_http, rota, status_code, tempo_processamento_ms, origem
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'OFFLINE')
            RETURNING
              id, data_hora, ip_cliente, profissional_id,
              metodo_http, rota, status_code, tempo_processamento_ms, origem
          `;

        const params = id
          ? [
              id,
              validDate,
              entry.ip_cliente,
              profissionalId,
              entry.metodo_http,
              entry.rota,
              entry.status_code,
              entry.tempo_processamento_ms,
            ]
          : [
              validDate,
              entry.ip_cliente,
              profissionalId,
              entry.metodo_http,
              entry.rota,
              entry.status_code,
              entry.tempo_processamento_ms,
            ];

        const result = await client.query<AuditLogRecord>(query, params);
        if (result.rows[0]) {
          inserted.push(result.rows[0]);
        } else {
          ignoredCount += 1;
        }
      }

      await client.query("COMMIT");
      return { inserted, ignoredCount };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async findAll(
    filter: AuditLogFilter
  ): Promise<{ rows: AuditLogRecord[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter.origem) {
      params.push(filter.origem);
      conditions.push(`a.origem = $${params.length}`);
    }

    if (filter.profissionalId && isValidUuid(filter.profissionalId)) {
      params.push(filter.profissionalId.trim());
      conditions.push(`a.profissional_id = $${params.length}`);
    }

    if (filter.metodoHttp) {
      params.push(filter.metodoHttp.toUpperCase());
      conditions.push(`a.metodo_http = $${params.length}`);
    }

    if (filter.rota) {
      params.push(`%${filter.rota}%`);
      conditions.push(`a.rota ILIKE $${params.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM audit_logs a
      ${whereClause}
    `;
    const countResult = await pool.query<{ total: number }>(countQuery, params);
    const total = countResult.rows[0]?.total ?? 0;

    const dataParams = [...params, filter.limit, filter.offset];
    const dataQuery = `
      SELECT
        a.id,
        a.data_hora,
        a.ip_cliente,
        a.profissional_id,
        p.nome AS profissional_nome,
        p.registro AS profissional_registro,
        a.metodo_http,
        a.rota,
        a.status_code,
        a.tempo_processamento_ms,
        a.origem
      FROM audit_logs a
      LEFT JOIN profissionais p ON p.id = a.profissional_id
      ${whereClause}
      ORDER BY a.data_hora DESC
      LIMIT $${dataParams.length - 1}
      OFFSET $${dataParams.length}
    `;

    const dataResult = await pool.query<AuditLogRecord>(dataQuery, dataParams);
    return { rows: dataResult.rows, total };
  }
}

export const auditLogRepository = new AuditLogRepository();
