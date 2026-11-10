import Fastify = require("fastify");
import cors = require("@fastify/cors");

const app = Fastify({ logger: true });
app.register(cors, { origin: "*" });

app.get("/health", async () => {
  return { service: "api-logs-node", status: "online" };
});

const port = Number(process.env.PORT) || 3001;
app.listen({ port, host: "127.0.0.1" }).then(() => {
  console.log(`Log API running on port ${port}`);
});
