# MedicalField — Prontuário Médico de Emergência (Offline-First)

Sistema de prontuário eletrônico de emergência projetado para equipes de resgate e socorristas (SAMU / pré-hospitalar) operarem com **persistência offline real**, sincronização idempotente com resolução de conflitos, geração de Ficha de Atendimento em PDF, envio por e-mail e auditoria completa **LGPD**.

> **Disciplina:** 4815206 - Arquiteturas de Software (UNIVATES — Prof. Fabrício — 2026/B)  
> **Ambiente de Produção (VM UNIVATES):** `http://177.44.248.55/`

---

## Estrutura do Monorepo

```text
medical-field/
├── backend-core-java/       # API 1: Java 21 + Spring Boot 4 + JPA + Security (Porta 8080 -> /api/core)
├── backend-docs-python/     # API 2: Python 3 + FastAPI + ReportLab + SMTP   (Porta 8000 -> /api/docs)
├── backend-logs-node/       # API 3: Node.js 20 + TypeScript + Fastify + pg  (Porta 3001 -> /api/logs)
├── web-admin/               # Portal Administrativo: React 19 + TS + Vite    (Nginx -> /)
├── mobile-client/           # App Offline-First: React Native + Expo + SQLite
├── database/                # Schema PostgreSQL + Seed idempotente (init.sql)
├── docs/                    # Documentação oficial de entrega (Arquitetura, DER, APIs, Postman, Roteiro)
├── ecosystem.config.js      # Orquestração PM2 das 3 APIs na VM
└── deploy.sh                # Script automatizado de build e reload na VM
```

---

## Documentação de Entrega (`docs/`)

- **[Modelo de Arquitetura e 6 Padrões de Projeto](docs/ARQUITETURA.md)** — Diagrama Mermaid da arquitetura multi-linguagem, fluxo de sequência Offline-First e mapeamento exato dos 6 padrões obrigatórios no código.
- **[Modelagem dos Bancos de Dados (DER)](docs/MODELAGEM_BANCO.md)** — DER completo do PostgreSQL Central (`medicalfield`) e do SQLite Local (`medicalfield_offline.db`).
- **[Documentação das APIs](docs/APIS.md)** — Especificação de todos os endpoints das 3 APIs.
- **[Collection do Postman v2.1](docs/MedicalField.postman_collection.json)** — Pronta para importar com variáveis configuradas e captura automática de JWT no login.
- **[Roteiro de Testes (17 Passos)](docs/ROTEIRO_TESTES.md)** — Passo a passo completo da demonstração na VM da UNIVATES.

---

## Deploy na VM Linux (`177.44.248.55`)

```bash
cd ~/medical-field
./deploy.sh
PGPASSWORD=postgres psql -h localhost -U postgres -d medicalfield -f database/init.sql
```

Para envio de e-mails na API Python, configure `backend-docs-python/.env` na VM com base em [`backend-docs-python/.env.example`](backend-docs-python/.env.example) e reinicie com `pm2 restart api-docs-python`.

---

## Execução do Aplicativo Mobile (Android via Expo Go)

```powershell
cd mobile-client
npm install
npx expo start
```

Escaneie o QR Code no aplicativo **Expo Go** no Android (ou utilize `npx expo start --tunnel` caso esteja em redes diferentes).

**Credenciais padrão (seed):** `CRM-RS12345` / `123456` (também `COREN-RS9999` e `SOC-001`).
