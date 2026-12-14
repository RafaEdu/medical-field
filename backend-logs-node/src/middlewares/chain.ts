import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import {
  auditLogRepository,
  isValidUuid,
} from "../repositories/auditLogRepository";

const PUBLIC_PATHS = new Set(["/health"]);

export function extractClientIp(request: FastifyRequest): string {
  const realIp = request.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim().length > 0) {
    return realIp.trim();
  }

  const forwardedFor = request.headers["x-forwarded-for"];
  if (typeof forwardedFor === "string" && forwardedFor.trim().length > 0) {
    return forwardedFor.split(",")[0].trim();
  }

  return request.ip || "unknown";
}

function getPathname(url: string): string {
  const queryIndex = url.indexOf("?");
  return queryIndex >= 0 ? url.slice(0, queryIndex) : url;
}

/**
 * [PADRÃO DE PROJETO: CHAIN OF RESPONSIBILITY — Hooks de Ciclo de Vida Fastify (API Logs Node.js)]
 * - Como funciona (3 elos encadeados registrados em `server.ts` -> `buildServer`):
 *   • Elo 1 (`onRequest` — Contexto & Timing): inicia cronômetro de alta precisão e extrai IP real (`extractClientIp`).
 *   • Elo 2 (`onRequest` — Autenticação JWT): valida o token `HS256` emitido pela API Java; se inválido, interrompe com `401`.
 *   • Elo 3 (`onResponse` — Auditoria LGPD): calcula `tempo_processamento_ms` e persiste o acesso em `audit_logs` (`origem = 'ONLINE'`).
 * - Onde é acionado no outro lado do projeto:
 *   • Portal Web: `AuditoriaPage.tsx` (`web-admin/src/services/api.ts` -> `logsApi.listLogs` -> `GET /api/logs/log`).
 *   • App Mobile: `SyncOutboxManager.ts` (`drainOutboxAndLogs` -> `apiClient.pushOfflineLogs` -> `POST /api/logs/log`).
 */
export function registerMiddlewareChain(app: FastifyInstance): void {
  // Elo 1: Captura timestamp de início e IP real do cliente
  app.addHook("onRequest", async (request: FastifyRequest) => {
    request.requestStartNs = process.hrtime.bigint();
    request.clientIp = extractClientIp(request);
  });

  // Elo 2: Validação JWT (exceto rotas públicas e preflight CORS)
  app.addHook(
    "onRequest",
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.method === "OPTIONS") {
        return;
      }

      const pathname = getPathname(request.url);
      if (PUBLIC_PATHS.has(pathname)) {
        return;
      }

      const authHeader = request.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return reply.code(401).send({
          error: "Unauthorized",
          message: "Token Bearer ausente ou malformado.",
        });
      }

      const token = authHeader.slice("Bearer ".length).trim();
      if (!token) {
        return reply.code(401).send({
          error: "Unauthorized",
          message: "Token JWT vazio.",
        });
      }

      try {
        const decoded = jwt.verify(token, env.jwtSecret, {
          algorithms: ["HS256"],
        }) as JwtPayload;

        const rawProfId =
          typeof decoded.sub === "string"
            ? decoded.sub
            : typeof decoded.profissional_id === "string"
              ? decoded.profissional_id
              : null;

        request.authUser = {
          profissionalId: isValidUuid(rawProfId) ? rawProfId : null,
          registro:
            typeof decoded.registro === "string" ? decoded.registro : undefined,
          nome: typeof decoded.nome === "string" ? decoded.nome : undefined,
          cargo: typeof decoded.cargo === "string" ? decoded.cargo : undefined,
        };
      } catch (err) {
        const message =
          err instanceof jwt.TokenExpiredError
            ? "Token JWT expirado."
            : "Token JWT inválido.";
        return reply.code(401).send({
          error: "Unauthorized",
          message,
        });
      }
    }
  );

  // Elo 3: Gravação automática de auditoria LGPD para cada requisição HTTP
  app.addHook(
    "onResponse",
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.method === "OPTIONS") {
        return;
      }

      const elapsedMs = request.requestStartNs
        ? Math.max(
            0,
            Math.round(
              Number(process.hrtime.bigint() - request.requestStartNs) /
                1_000_000
            )
          )
        : 0;

      const rota = `/api/logs${request.url}`;

      try {
        await auditLogRepository.insertSingle({
          data_hora: new Date(),
          ip_cliente: request.clientIp || extractClientIp(request),
          profissional_id: request.authUser?.profissionalId ?? null,
          metodo_http: request.method.toUpperCase(),
          rota,
          status_code: reply.statusCode,
          tempo_processamento_ms: elapsedMs,
          origem: "ONLINE",
        });
      } catch (err) {
        request.log.error(
          { err },
          "Falha ao persistir log de auditoria LGPD em audit_logs"
        );
      }
    }
  );
}
