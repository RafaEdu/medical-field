import * as SQLite from 'expo-sqlite';

const DB_NAME = 'medicalfield_offline.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Inicializa o banco SQLite local espelhando as tabelas clínicas do PostgreSQL
 * + tabela de fila transacional `sync_outbox` + tabela `logs_offline` + `app_session`.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS app_session (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          token TEXT NOT NULL,
          profissional_id TEXT NOT NULL,
          profissional_nome TEXT NOT NULL,
          profissional_registro TEXT NOT NULL,
          profissional_cargo TEXT NOT NULL,
          api_base_url TEXT NOT NULL,
          last_pull_at TEXT,
          last_push_at TEXT
        );

        CREATE TABLE IF NOT EXISTS medicamentos (
          id TEXT PRIMARY KEY NOT NULL,
          nome TEXT NOT NULL,
          principio_ativo TEXT NOT NULL,
          dosagem_padrao TEXT NOT NULL,
          contra_indicacoes TEXT,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS pessoas (
          id TEXT PRIMARY KEY NOT NULL,
          nome TEXT NOT NULL,
          cpf TEXT NOT NULL UNIQUE,
          data_nascimento TEXT,
          email_contato TEXT,
          telefone_contato TEXT,
          updated_at TEXT NOT NULL,
          synced INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS prontuarios (
          id TEXT PRIMARY KEY NOT NULL,
          pessoa_id TEXT NOT NULL,
          tipo_sanguineo TEXT,
          alergias TEXT,
          historico_clinico TEXT,
          updated_at TEXT NOT NULL,
          synced INTEGER NOT NULL DEFAULT 1,
          FOREIGN KEY (pessoa_id) REFERENCES pessoas(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS atendimentos (
          id TEXT PRIMARY KEY NOT NULL,
          prontuario_id TEXT NOT NULL,
          profissional_id TEXT NOT NULL,
          profissional_nome TEXT,
          profissional_registro TEXT,
          escala_glasgow INTEGER NOT NULL,
          protocolo_triagem TEXT NOT NULL,
          sinais_vitais TEXT NOT NULL DEFAULT '{}',
          medicamentos_aplicados TEXT NOT NULL DEFAULT '[]',
          observacoes TEXT,
          data_atendimento TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          synced INTEGER NOT NULL DEFAULT 1,
          FOREIGN KEY (prontuario_id) REFERENCES prontuarios(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS sync_outbox (
          id TEXT PRIMARY KEY NOT NULL,
          entity_type TEXT NOT NULL CHECK (entity_type IN ('PESSOA', 'PRONTUARIO', 'ATENDIMENTO')),
          entity_id TEXT NOT NULL,
          payload TEXT NOT NULL,
          created_at TEXT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          last_error TEXT
        );

        CREATE TABLE IF NOT EXISTS logs_offline (
          id TEXT PRIMARY KEY NOT NULL,
          data_hora TEXT NOT NULL,
          ip_cliente TEXT NOT NULL,
          profissional_id TEXT,
          metodo_http TEXT NOT NULL,
          rota TEXT NOT NULL,
          status_code INTEGER NOT NULL,
          tempo_processamento_ms INTEGER NOT NULL,
          synced INTEGER NOT NULL DEFAULT 0
        );

        CREATE INDEX IF NOT EXISTS idx_mobile_prontuarios_pessoa ON prontuarios(pessoa_id);
        CREATE INDEX IF NOT EXISTS idx_mobile_atendimentos_prontuario ON atendimentos(prontuario_id);
        CREATE INDEX IF NOT EXISTS idx_mobile_outbox_created ON sync_outbox(created_at ASC);
        CREATE INDEX IF NOT EXISTS idx_mobile_logs_synced ON logs_offline(synced);
      `);
      return db;
    })();
  }
  return dbPromise;
}
