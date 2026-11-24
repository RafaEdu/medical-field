import "dotenv/config";

export const env = {
  port: Number(process.env.PORT) || 3001,
  host: process.env.HOST || "127.0.0.1",
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/medicalfield",
  jwtSecret:
    process.env.JWT_SECRET ||
    "eb419e28f4bf3483eb8e8639c896caaf7509a53dc28cc2bd3369b4dd4d6822d9",
};
