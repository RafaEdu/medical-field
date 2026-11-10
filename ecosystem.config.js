module.exports = {
  apps: [
    {
      name: "api-core-java",
      cwd: "./backend-core-java",
      script: "java",
      args: "-Xms128m -Xmx384m -jar target/app.jar",
      env: {
        SERVER_PORT: 8080,
        SPRING_DATASOURCE_URL: "jdbc:postgresql://localhost:5432/medicalfield",
        SPRING_DATASOURCE_USERNAME: "postgres",
        SPRING_DATASOURCE_PASSWORD: "postgres",
        JWT_SECRET: "",
      },
    },
    {
      name: "api-docs-python",
      cwd: "./backend-docs-python",
      script: "./venv/bin/uvicorn",
      args: "main:app --host 127.0.0.1 --port 8000",
      interpreter: "none",
      env: {
        DATABASE_URL:
          "postgresql://postgres:postgres@localhost:5432/medicalfield",
        JWT_SECRET: "",
      },
    },
    {
      name: "api-logs-node",
      cwd: "./backend-logs-node",
      script: "dist/server.js",
      env: {
        PORT: 3001,
        DATABASE_URL:
          "postgresql://postgres:postgres@localhost:5432/medicalfield",
        JWT_SECRET: "",
      },
    },
  ],
};
