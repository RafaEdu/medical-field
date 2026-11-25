# MedicalField — Modelagem dos Bancos de Dados (DER)

O sistema adota **persistência dual**:
1. **PostgreSQL Central (`medicalfield`)** na VM Linux — fonte de verdade centralizada, compartilhada pelas 3 APIs autônomas.
2. **SQLite Local (`medicalfield_offline.db`)** no aplicativo mobile — espelho local + fila transacional (`sync_outbox`) + trilha de auditoria offline (`logs_offline`) + sessão persistida (`app_session`).

---

## 1. DER — Banco de Dados Central (PostgreSQL)

Script oficial de criação e seed idempotente: [`database/init.sql`](../database/init.sql).

```mermaid
erDiagram
    PROFISSIONAIS {
        uuid id PK
        varchar nome
        varchar registro UK "CRM / COREN / ID"
        varchar senha_hash "BCrypt"
        varchar cargo
        timestamptz created_at
    }

    MEDICAMENTOS {
        uuid id PK
        varchar nome
        varchar principio_ativo
        varchar dosagem_padrao
        text contra_indicacoes
        timestamptz updated_at
    }

    PESSOAS {
        uuid id PK "UUID v4 gerado no cliente ou servidor"
        varchar nome
        varchar cpf UK
        date data_nascimento
        varchar email_contato
        varchar telefone_contato
        timestamptz updated_at
    }

    PRONTUARIOS {
        uuid id PK "UUID v4 gerado no cliente ou servidor"
        uuid pessoa_id FK
        varchar tipo_sanguineo
        text alergias
        text historico_clinico
        timestamptz updated_at
    }

    ATENDIMENTOS {
        uuid id PK "UUID v4 gerado no cliente ou servidor"
        uuid prontuario_id FK
        uuid profissional_id FK
        integer escala_glasgow "CHECK 3..15"
        varchar protocolo_triagem
        jsonb sinais_vitais
        jsonb medicamentos_aplicados
        text observacoes
        timestamptz data_atendimento
        timestamptz updated_at
    }

    AUDIT_LOGS {
        uuid id PK
        timestamptz data_hora
        varchar ip_cliente
        uuid profissional_id "Nullable (ex: 401/health)"
        varchar metodo_http
        varchar rota
        integer status_code
        integer tempo_processamento_ms
        varchar origem "ONLINE | OFFLINE"
    }

    PESSOAS ||--o{ PRONTUARIOS : "possui"
    PRONTUARIOS ||--o{ ATENDIMENTOS : "registra"
    PROFISSIONAIS ||--o{ ATENDIMENTOS : "realiza"
    PROFISSIONAIS ||--o{ AUDIT_LOGS : "audita (logico)"
```

### Índices do PostgreSQL
- `idx_prontuarios_pessoa_id` em `prontuarios(pessoa_id)`
- `idx_atendimentos_prontuario_id` em `atendimentos(prontuario_id)`
- `idx_atendimentos_profissional_id` em `atendimentos(profissional_id)`
- `idx_atendimentos_data_atendimento` em `atendimentos(data_atendimento DESC)`
- `idx_audit_logs_data_hora` em `audit_logs(data_hora DESC)`
- `idx_audit_logs_profissional_id` em `audit_logs(profissional_id)`
- `idx_audit_logs_origem` em `audit_logs(origem)`

---

## 2. DER — Banco de Dados Local Mobile (SQLite)

Implementado em [`mobile-client/src/database/sqlite.ts`](../mobile-client/src/database/sqlite.ts) usando `expo-sqlite` em modo `WAL` com `PRAGMA foreign_keys = ON`.

```mermaid
erDiagram
    APP_SESSION {
        integer id PK "CHECK id = 1"
        text token "JWT Bearer"
        text profissional_id
        text profissional_nome
        text profissional_registro
        text profissional_cargo
        text api_base_url
        text last_pull_at
        text last_push_at
    }

    MEDICAMENTOS {
        text id PK "UUID"
        text nome
        text principio_ativo
        text dosagem_padrao
        text contra_indicacoes
        text updated_at
    }

    PESSOAS {
        text id PK "UUID v4"
        text nome
        text cpf UK
        text data_nascimento "ISO YYYY-MM-DD"
        text email_contato
        text telefone_contato
        text updated_at
        integer synced "0 = pendente | 1 = sync"
    }

    PRONTUARIOS {
        text id PK "UUID v4"
        text pessoa_id FK
        text tipo_sanguineo
        text alergias
        text historico_clinico
        text updated_at
        integer synced "0 = pendente | 1 = sync"
    }

    ATENDIMENTOS {
        text id PK "UUID v4"
        text prontuario_id FK
        text profissional_id
        text profissional_nome
        text profissional_registro
        integer escala_glasgow
        text protocolo_triagem
        text sinais_vitais "JSON serializado"
        text medicamentos_aplicados "JSON serializado"
        text observacoes
        text data_atendimento
        text updated_at
        integer synced "0 = pendente | 1 = sync"
    }

    SYNC_OUTBOX {
        text id PK "UUID v4"
        text entity_type "PESSOA | PRONTUARIO | ATENDIMENTO"
        text entity_id "UUID da entidade"
        text payload "JSON completo"
        text created_at "Ordem FIFO"
        integer attempts
        text last_error
    }

    LOGS_OFFLINE {
        text id PK "UUID v4"
        text data_hora
        text ip_cliente
        text profissional_id
        text metodo_http
        text rota
        integer status_code
        integer tempo_processamento_ms
        integer synced "0 = pendente | 1 = enviado"
    }

    PESSOAS ||--o{ PRONTUARIOS : "possui"
    PRONTUARIOS ||--o{ ATENDIMENTOS : "registra"
```

---

## 3. Estratégia de Integridade, Idempotência e Conflitos

1. **UUID v4 gerado no cliente:** Ao criar `Pessoa` + `Prontuário` + `Atendimento` 100% offline, o aplicativo gera os 3 UUIDs v4 localmente, garantindo integridade de chaves estrangeiras (`prontuarios.pessoa_id` e `atendimentos.prontuario_id`) antes mesmo de tocar no servidor.
2. **Ordem de Dependência na Transação:** A fila `sync_outbox` drena para `POST /api/core/sync` (`@Transactional`) sempre na ordem `pessoas` → `prontuarios` → `atendimentos`.
3. **Idempotência + Last-Write-Wins:** Se uma requisição de sincronização for reenviada (por exemplo, queda de rede após o commit no servidor), a `LastWriteWinsStrategy` identifica o UUID existente, compara `updated_at` e evita qualquer duplicação ou sobrescrita por registro mais antigo.
4. **Reconciliação por CPF:** Caso dois dispositivos offline cadastrem o mesmo CPF com UUIDs diferentes, o `ClinicalService` reconcilia pelo CPF e remapeia automaticamente o `pessoa_id` dos prontuários do lote.
5. **Logs Offline Idempotentes:** A tabela `logs_offline` envia registros com `id` (UUID) para `POST /api/logs/log`, que executa `INSERT ... ON CONFLICT (id) DO NOTHING` com `origem = 'OFFLINE'`.
