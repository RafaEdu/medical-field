# MedicalField — Modelo de Arquitetura e Padrões de Projeto

> **Disciplina:** 4815206 - Arquiteturas de Software (UNIVATES — Prof. Fabrício — 2026/B)  
> **Ambiente de Produção:** VM Linux Ubuntu (`177.44.248.55` / `VMLS55`), execução nativa orquestrada via **Nginx** + **PM2** + **PostgreSQL**.

---

## 1. Visão Geral da Arquitetura (Multi-Linguagem + Offline-First)

```mermaid
flowchart TB
    subgraph Clientes["Camada de Apresentação (2 Interfaces Gráficas)"]
        WEB["Portal Web Admin<br/>ReactJS + TypeScript + Vite"]
        MOB["Aplicativo Mobile Offline-First<br/>React Native + Expo + TypeScript"]
        SQLITE[("SQLite Local<br/>medicalfield_offline.db<br/>(Espelho + sync_outbox + logs_offline)")]
        NET["NetworkMonitor + SyncOutboxManager<br/>(NetInfo + Observer Pattern)"]

        MOB <--> SQLITE
        MOB <--> NET
        NET <--> SQLITE
    end

    subgraph VM["VM Linux UNIVATES (177.44.248.55)"]
        NGINX["Nginx Reverse Proxy / API Gateway<br/>Porta 80 (X-Real-IP / X-Forwarded-For)"]

        subgraph PM2["Process Manager (PM2 — ecosystem.config.js)"]
            JAVA["API 1: Core Clínico & Sync<br/>Java 21 + Spring Boot 4 + JPA<br/>127.0.0.1:8080 (/api/core/*)"]
            PY["API 2: Documentos & E-mail<br/>Python 3 + FastAPI + ReportLab<br/>127.0.0.1:8000 (/api/docs/*)"]
            NODE["API 3: Auditoria & Logs Offline<br/>Node.js 20 + TypeScript + Fastify<br/>127.0.0.1:3001 (/api/logs/*)"]
        end

        PG[("PostgreSQL Central<br/>Banco: medicalfield<br/>Porta 5432")]
    end

    SMTP["Servidor SMTP Externo<br/>(Gmail)"]

    WEB -->|"HTTP /api/*"| NGINX
    MOB -->|"HTTP /api/core/* e /api/logs/*"| NGINX

    NGINX -->|"/"| WEB
    NGINX -->|"/api/core/"| JAVA
    NGINX -->|"/api/docs/"| PY
    NGINX -->|"/api/logs/"| NODE

    JAVA <--> PG
    PY <--> PG
    NODE <--> PG
    PY -->|"TLS/SSL + PDF Anexo"| SMTP
```

---

## 2. Fluxo de Operação Offline-First e Sincronização Idempotente

```mermaid
sequenceDiagram
    participant U as Socorrista (Android)
    participant UI as Mobile UI + Repository
    participant DB as SQLite Local
    participant OBS as NetworkMonitor / SyncOutboxManager
    participant CORE as API 1 Core (Java)
    participant LOGS as API 3 Logs (Node)
    participant PG as PostgreSQL Central

    Note over U,DB: Cenário Offline (Modo Avião ou Switch Offline)
    U->>UI: Registra Pessoa + Prontuário + Atendimento
    UI->>DB: Grava com UUID v4 (synced = 0)
    UI->>DB: Enfileira em sync_outbox (PESSOA → PRONTUARIO → ATENDIMENTO)
    UI->>DB: Registra trilha local em logs_offline

    Note over OBS,PG: Retorno da Conectividade (Observer Pattern)
    OBS->>OBS: NetInfo detecta Offline → Online
    OBS->>DB: Lê fila sync_outbox e logs_offline pendentes
    OBS->>CORE: POST /api/core/sync (Bearer JWT, transação única)
    CORE->>CORE: LastWriteWinsStrategy (compara UUID e updated_at)
    CORE->>PG: Persiste Pessoa → Prontuário → Atendimento (idempotente)
    CORE->>PG: LgpdAuditFilter grava log ONLINE em audit_logs
    CORE-->>OBS: 200 OK (resumo de criados/atualizados)
    OBS->>DB: Remove da sync_outbox e marca synced = 1

    OBS->>LOGS: POST /api/logs/log (lote logs_offline)
    LOGS->>PG: Persiste em audit_logs com origem = 'OFFLINE'
    LOGS-->>OBS: 201 Created
    OBS->>DB: Marca logs_offline.synced = 1
```

---

## 3. Segurança Unificada (JWT) e Conformidade LGPD

- **JWT Unificado (`HS256`):** Emitido exclusivamente pela API Java em `POST /api/core/auth/login` após validação BCrypt do registro profissional (`CRM`, `COREN` ou `ID`) e senha. Todas as 3 APIs compartilham a variável `JWT_SECRET` (64 caracteres) e validam o token de forma autônoma (stateless), extraindo `sub` (`profissional_id`), `registro`, `nome` e `cargo`.
- **Auditoria LGPD nas 3 APIs:** Toda requisição HTTP é interceptada e gravada na tabela `audit_logs` contendo `data_hora`, `ip_cliente` (via `X-Real-IP` / `X-Forwarded-For` do Nginx), `profissional_id`, `metodo_http`, `rota`, `status_code`, `tempo_processamento_ms` e `origem` (`ONLINE` para requisições diretas e `OFFLINE` para trilha ingerida do aplicativo mobile).

---

## 4. Mapeamento dos 6 Padrões de Projeto Obrigatórios

| #   | Padrão de Projeto                  | Módulo(s)                                                         | Responsabilidade no MedicalField                                                                                                                                                                                         | Arquivos Principais                                                                                                                                                                                             |
| --- | ---------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Repository Pattern**             | Mobile (React Native), Backend Java, Backend Node, Backend Python | Isola a lógica de negócio/UI dos mecanismos de persistência (SQLite local, chamadas HTTP Axios e PostgreSQL via Spring Data JPA / `pg` / `psycopg2`).                                                                    | `mobile-client/src/repositories/clinicalRepository.ts`<br/>`backend-core-java/.../repository/*.java`<br/>`backend-logs-node/src/repositories/auditLogRepository.ts`<br/>`backend-docs-python/app/repository.py` |
| 2   | **Strategy Pattern**               | Backend Java (`backend-core-java`)                                | Encapsula a política de resolução de conflitos e merge idempotente na sincronização (`SyncMergeStrategy` → `LastWriteWinsStrategy` baseada em `updated_at`).                                                             | `backend-core-java/.../pattern/strategy/SyncMergeStrategy.java`<br/>`backend-core-java/.../pattern/strategy/LastWriteWinsStrategy.java`                                                                         |
| 3   | **Observer Pattern**               | Mobile (`mobile-client`)                                          | `NetworkMonitor` (Subject) monitora `@react-native-community/netinfo` + switch `Offline` e notifica o `SyncOutboxManager` (Observer) para drenar automaticamente a fila `sync_outbox` e `logs_offline` ao voltar online. | `mobile-client/src/patterns/NetworkMonitor.ts`<br/>`mobile-client/src/patterns/SyncOutboxManager.ts`                                                                                                            |
| 4   | **Chain of Responsibility**        | Todas as 3 APIs Backend                                           | Cadeia encadeada de filtros/middlewares HTTP para medição de tempo, extração do IP real, validação JWT (`401`) e persistência automática de auditoria LGPD em `audit_logs`.                                              | `backend-core-java/.../security/LgpdAuditFilter.java` + `JwtAuthenticationFilter.java`<br/>`backend-docs-python/main.py`<br/>`backend-logs-node/src/middlewares/chain.ts`                                       |
| 5   | **Facade Pattern**                 | Backend Python (`backend-docs-python`)                            | `FichaAtendimentoFacade` fornece uma interface única para consultar dados clínicos consolidados no PostgreSQL, gerar o PDF em memória (ReportLab) e enviar e-mail com anexo (SMTP).                                      | `backend-docs-python/app/facade.py`<br/>`backend-docs-python/app/pdf_generator.py`<br/>`backend-docs-python/app/email_service.py`                                                                               |
| 6   | **Factory Method + Builder (DTO)** | Backend Java (`backend-core-java`)                                | `ProtocoloTriagemFactory` encapsula regras de classificação Manchester, START e Glasgow (`3–8`, `9–12`, `13–15`); DTOs com `@Builder` desacoplam entidades JPA da camada REST.                                           | `backend-core-java/.../pattern/factory/ProtocoloTriagemFactory.java`<br/>`backend-core-java/.../dto/*.java`                                                                                                     |

---

## 5. Stack Tecnológica Consolidada

| Módulo                       | Tecnologia                                                                                       | Porta / Hospedagem                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| **API 1 — Core Clínico**     | Java 21, Spring Boot 4.1.2, Spring Security 7, Spring Data JPA, Hibernate 7, JJWT 0.12.6, Lombok | `127.0.0.1:8080` → `/api/core/`              |
| **API 2 — Docs & E-mail**    | Python 3, FastAPI, Uvicorn, ReportLab, `psycopg2`, `PyJWT`, `smtplib`                            | `127.0.0.1:8000` → `/api/docs/`              |
| **API 3 — Logs & Auditoria** | Node.js 20, TypeScript, Fastify 5, `pg`, `jsonwebtoken`                                          | `127.0.0.1:3001` → `/api/logs/`              |
| **Portal Web Admin**         | React 19, TypeScript, Vite 8, Axios, React Router (`HashRouter`), Lucide Icons                   | Estático via Nginx (`http://177.44.248.55/`) |
| **Cliente Mobile**           | React Native, Expo SDK 58, TypeScript, `expo-sqlite`, `@react-native-community/netinfo`, Axios   | Android (Expo Go / EAS Build)                |
| **Banco Central**            | PostgreSQL (`medicalfield`)                                                                      | `127.0.0.1:5432`                             |
| **Banco Embarcado**          | SQLite (`medicalfield_offline.db`, WAL mode)                                                     | Armazenamento local do dispositivo           |
