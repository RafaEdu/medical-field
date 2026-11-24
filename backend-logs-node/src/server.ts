import Fastify from "fastify";
import cors from "@fastify/cors";
import { env } from "./config/env";
import { checkDatabaseConnection, pool } from "./db/pool";
import { registerMiddlewareChain } from "./middlewares/chain";
import { registerLogRoutes } from "./routes/logRoutes";

export function buildServer() {
  const app = Fastify({ logger: true });

  app.register(cors, {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["X-Total-Count"],
  });

  // Chain of Responsibility: Timing + IP + JWT Auth + LGPD Audit Log
  registerMiddlewareChain(app);

  // Rota pública de Healthcheck
  app.get("/health", async () => {
    const dbOk = await checkDatabaseConnection();
    return {
      service: "api-logs-node",
      status: "online",
      database: dbOk ? "connected" : "disconnected",
    };
  });

  // Rotas autenticadas de auditoria e ingestão offline
  app.register(registerLogRoutes);

  return app;
}

if (require.main === module) {
  const app = buildServer();

  const shutdown = async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  app
    .listen({ port: env.port, host: env.host })
    .then(() => {
      console.log(`Log API running on http://${env.host}:${env.port}`);
    })
    .catch((err) => {
      app.log.error(err);
      process.exit(1);
    });
}
