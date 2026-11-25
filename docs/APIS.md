# MedicalField — Documentação das APIs REST

> **Gateway Base (Produção VM UNIVATES):** `http://177.44.248.55/api`  
> **Autenticação:** `Authorization: Bearer <token>` em todas as rotas, exceto `GET */health` e `POST /api/core/auth/login`.  
> **Collection Postman importável:** [`docs/MedicalField.postman_collection.json`](./MedicalField.postman_collection.json)

---

## 1. API 1 — Core Clínico, Autenticação e Sync (`backend-core-java`)

- **Base URL:** `http://177.44.248.55/api/core`
- **Stack:** Java 21 + Spring Boot 4 + Spring Security 7 + Spring Data JPA + JJWT

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/health` | Pública | Verifica status da API Java e conexão com PostgreSQL |
| `POST` | `/auth/login` | Pública | Autentica profissional (`registro` + `senha`) e retorna JWT HS256 (24h) |
| `GET` | `/auth/me` | JWT | Retorna dados do profissional autenticado |
| `GET` | `/medicamento` | JWT | Lista medicamentos cadastrados ordenados por nome |
| `POST` | `/medicamento` | JWT | Cadastra ou atualiza medicamento |
| `GET` | `/pessoa` | JWT | Lista pessoas/pacientes |
| `GET` | `/pessoa/{id}` | JWT | Consulta pessoa por UUID |
| `POST` | `/pessoa` | JWT | Cria ou mescla pessoa (idempotente via `LastWriteWinsStrategy`) |
| `GET` | `/prontuario` | JWT | Lista todos os prontuários com dados do paciente |
| `GET` | `/prontuario/{id}` | JWT | Busca prontuário por UUID do prontuário (ou fallback por `pessoa_id`) |
| `GET` | `/prontuario/pessoa/{pessoaId}` | JWT | Lista prontuários de uma pessoa específica |
| `POST` | `/prontuario` | JWT | Cria ou mescla prontuário (idempotente via `LastWriteWinsStrategy`) |
| `GET` | `/atendimento` | JWT | Lista todos os atendimentos ordenados por `data_atendimento DESC` |
| `GET` | `/atendimento/{id}` | JWT | Busca atendimento por UUID (ou lista por `prontuario_id`/`pessoa_id`) |
| `GET` | `/atendimento/prontuario/{prontuarioId}` | JWT | Lista atendimentos vinculados a um prontuário |
| `GET` | `/atendimento/pessoa/{pessoaId}` | JWT | Lista atendimentos de uma pessoa |
| `POST` | `/atendimento` | JWT | Registra/mescla atendimento (usa `ProtocoloTriagemFactory` + `LastWriteWinsStrategy`) |
| `POST` | `/sync` | JWT | Recebe pacote offline (`pessoas`, `prontuarios`, `atendimentos`) em transação única `@Transactional` |
| `GET` | `/sync/pull` | JWT | Retorna snapshot consolidado (`medicamentos`, `pessoas`, `prontuarios`, `atendimentos`) para o Mobile |

### Exemplos de Payload (API Core)

**`POST /api/core/auth/login`**
```json
{
  "registro": "CRM-RS12345",
  "senha": "123456"
}
```

**`POST /api/core/sync`**
```json
{
  "pessoas": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "nome": "Maria Clara Souza",
      "cpf": "987.654.321-11",
      "data_nascimento": "1992-08-14",
      "email_contato": "maria.clara@example.com",
      "telefone_contato": "(51) 99888-7766",
      "updated_at": "2026-11-24T22:00:00Z"
    }
  ],
  "prontuarios": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440002",
      "pessoa_id": "550e8400-e29b-41d4-a716-446655440001",
      "tipo_sanguineo": "A+",
      "alergias": "Dipirona",
      "historico_clinico": "Asma leve",
      "updated_at": "2026-11-24T22:00:01Z"
    }
  ],
  "atendimentos": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440003",
      "prontuario_id": "550e8400-e29b-41d4-a716-446655440002",
      "escala_glasgow": 14,
      "protocolo_triagem": "MANCHESTER - AMARELO (Urgente)",
      "sinais_vitais": {
        "pressao_arterial": "130/85 mmHg",
        "frequencia_cardiaca": 96,
        "saturacao_o2": 97,
        "temperatura": 36.8
      },
      "medicamentos_aplicados": [
        { "nome": "Soro Fisiológico 0,9% 500mL", "dosagem": "500 mL IV" }
      ],
      "observacoes": "Atendimento registrado offline e sincronizado ao reconectar.",
      "data_atendimento": "2026-11-24T22:00:02Z",
      "updated_at": "2026-11-24T22:00:02Z"
    }
  ]
}
```

---

## 2. API 2 — Geração de PDF e Envio de E-mail (`backend-docs-python`)

- **Base URL:** `http://177.44.248.55/api/docs`
- **Stack:** Python 3 + FastAPI + ReportLab + `psycopg2` + `PyJWT` + `smtplib` (`FichaAtendimentoFacade`)

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/health` | Pública | Verifica status da API Python, conexão PostgreSQL e `smtp_configured` |
| `GET` | `/atendimento/{id}/pdf` | JWT | Gera e retorna a **Ficha de Atendimento em PDF** (`application/pdf`). Query opcional `?download=true\|false` |
| `POST` | `/atendimento/{id}/email` | JWT | Gera o PDF em memória e envia por e-mail SMTP como anexo. Aceita `{"email_destino": "..."}` ou `{}` (usa `email_contato` do paciente) |

---

## 3. API 3 — Auditoria LGPD e Ingestão de Logs Offline (`backend-logs-node`)

- **Base URL:** `http://177.44.248.55/api/logs`
- **Stack:** Node.js 20 + TypeScript + Fastify 5 + `pg` + `jsonwebtoken`

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/health` | Pública | Verifica status da API Node e conexão PostgreSQL |
| `POST` | `/log` | JWT | Ingere um log ou lote (`[...]` ou `{"logs": [...]}`) gerado offline pelo mobile, salvando em `audit_logs` com `origem = 'OFFLINE'` (idempotente por UUID) |
| `GET` | `/log` | JWT | Lista trilha de auditoria ordenada por `data_hora DESC`. Filtros opcionais: `origem=ONLINE\|OFFLINE`, `profissional_id`, `metodo_http`, `rota`, `limit`, `offset`. Retorna total no header `X-Total-Count` |
