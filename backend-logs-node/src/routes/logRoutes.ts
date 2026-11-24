import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  auditLogRepository,
  isValidUuid,
} from "../repositories/auditLogRepository";
import { AuditLogInput, AuditOrigin } from "../types/audit";

interface RawOfflineLogPayload {
  id?: unknown;
  data_hora?: unknown;
  ip_cliente?: unknown;
  profissional_id?: unknown;
  metodo_http?: unknown;
  rota?: unknown;
  status_code?: unknown;
  tempo_processamento_ms?: unknown;
}

interface GetLogsQuery {
  origem?: string;
  profissional_id?: string;
  metodo_http?: string;
  rota?: string;
  limit?: string;
  offset?: string;
}

function normalizeLogItems(body: unknown): RawOfflineLogPayload[] | null {
  if (Array.isArray(body)) {
    return body as RawOfflineLogPayload[];
  }
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (Array.isArray(record.logs)) {
      return record.logs as RawOfflineLogPayload[];
    }
    return [record as RawOfflineLogPayload];
  }
  return null;
}

export async function registerLogRoutes(app: FastifyInstance): Promise<void> {
  /**
   * POST /log (Autenticada)
   * Recebe um registro ou lote (array ou { logs: [...] }) de logs gerados no modo offline
   * do aplicativo mobile e persiste em `audit_logs` com origem = 'OFFLINE'.
   */
  app.post("/log", async (request: FastifyRequest, reply: FastifyReply) => {
    const rawItems = normalizeLogItems(request.body);
    if (!rawItems || rawItems.length === 0) {
      return reply.code(400).send({
        error: "Bad Request",
        message:
          "Envie um objeto de log, um array de logs ou um objeto { logs: [...] } não vazio.",
      });
    }

    const entries: AuditLogInput[] = [];
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      if (
        !item ||
        typeof item !== "object" ||
        typeof item.metodo_http !== "string" ||
        !item.metodo_http.trim() ||
        typeof item.rota !== "string" ||
        !item.rota.trim()
      ) {
        return reply.code(400).send({
          error: "Bad Request",
          message: `Item no índice ${i} inválido: os campos 'metodo_http' e 'rota' são obrigatórios.`,
        });
      }

      const statusCode =
        typeof item.status_code === "number" && Number.isFinite(item.status_code)
          ? Math.trunc(item.status_code)
          : 200;

      const tempoMs =
        typeof item.tempo_processamento_ms === "number" &&
        Number.isFinite(item.tempo_processamento_ms)
          ? Math.max(0, Math.trunc(item.tempo_processamento_ms))
          : 0;

      const profissionalId = isValidUuid(item.profissional_id)
        ? item.profissional_id.trim()
        : (request.authUser?.profissionalId ?? null);

      const ipCliente =
        typeof item.ip_cliente === "string" && item.ip_cliente.trim().length > 0
          ? item.ip_cliente.trim()
          : request.clientIp || "offline-mobile";

      entries.push({
        id: isValidUuid(item.id) ? item.id.trim() : null,
        data_hora:
          typeof item.data_hora === "string" ? item.data_hora : new Date(),
        ip_cliente: ipCliente,
        profissional_id: profissionalId,
        metodo_http: item.metodo_http.trim().toUpperCase().slice(0, 10),
        rota: item.rota.trim().slice(0, 500),
        status_code: statusCode,
        tempo_processamento_ms: tempoMs,
        origem: "OFFLINE",
      });
    }

    const { inserted, ignoredCount } =
      await auditLogRepository.insertOfflineBatch(entries);

    return reply.code(201).send({
      total_received: entries.length,
      inserted: inserted.length,
      ignored_duplicates: ignoredCount,
      logs: inserted,
    });
  });

  /**
   * GET /log (Autenticada)
   * Lista logs de auditoria ordenados por `data_hora DESC` para o Portal Web Admin.
   */
  app.get(
    "/log",
    async (
      request: FastifyRequest<{ Querystring: GetLogsQuery }>,
      reply: FastifyReply
    ) => {
      const { origem, profissional_id, metodo_http, rota, limit, offset } =
        request.query;

      let parsedOrigem: AuditOrigin | undefined;
      if (origem) {
        const upper = origem.toUpperCase();
        if (upper !== "ONLINE" && upper !== "OFFLINE") {
          return reply.code(400).send({
            error: "Bad Request",
            message: "Parâmetro 'origem' deve ser 'ONLINE' ou 'OFFLINE'.",
          });
        }
        parsedOrigem = upper;
      }

      if (profissional_id && !isValidUuid(profissional_id)) {
        return reply.code(400).send({
          error: "Bad Request",
          message: "Parâmetro 'profissional_id' deve ser um UUID válido.",
        });
      }

      const parsedLimit = Math.min(
        500,
        Math.max(1, Number.parseInt(limit ?? "100", 10) || 100)
      );
      const parsedOffset = Math.max(
        0,
        Number.parseInt(offset ?? "0", 10) || 0
      );

      const { rows, total } = await auditLogRepository.findAll({
        origem: parsedOrigem,
        profissionalId: profissional_id,
        metodoHttp: metodo_http,
        rota,
        limit: parsedLimit,
        offset: parsedOffset,
      });

      reply.header("X-Total-Count", String(total));
      return reply.code(200).send(rows);
    }
  );
}
