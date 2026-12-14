# MedicalField — Roteiro de Testes Obrigatório (17 Passos)

> **Portal Web (VM UNIVATES):** `http://177.44.248.55/`  
> **Credenciais de Teste:** `CRM-RS12345` / `123456` (ou `COREN-RS9999` / `123456` ou `SOC-001` / `123456`)

---

## Preparação Rápida Antes da Apresentação

1. Na VM (`univates@177.44.248.55`), confirmar serviços online:
   ```bash
   pm2 status
   ```
2. No PC local, iniciar o Expo para o celular Android:
   ```powershell
   cd mobile-client
   npx expo start
   ```
3. Abrir o Portal Web (`http://177.44.248.55/`) em uma aba do navegador e ter o cliente SQL (`psql` ou DBeaver) pronto para o Passo 9.

---

## Execução dos 17 Passos

| Passo  | Ambiente                  | Ação                                                                                                                                                                                                                                                                                                                                                                           | Resultado Esperado                                                                                                                                                                                                    |
| ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1**  | Portal Web                | Acessar `http://177.44.248.55/` e autenticar com `CRM-RS12345` / `123456`.                                                                                                                                                                                                                                                                                                     | Login bem-sucedido (JWT armazenado), redireciona para a tela **Início** com os contadores gerais.                                                                                                                     |
| **2**  | Portal Web                | Abrir **Cadastros** (abas **Medicamentos** e **Pacientes**).                                                                                                                                                                                                                                                                                                                   | Exibe os 5 medicamentos base e pacientes cadastrados.                                                                                                                                                                 |
| **3**  | Portal Web                | Abrir **Prontuários** e clicar em **Detalhes** em um registro.                                                                                                                                                                                                                                                                                                                 | Lista prontuários com tipo sanguíneo, alergias, histórico clínico e atendimentos vinculados.                                                                                                                          |
| **4**  | Portal Web                | Abrir **Atendimentos**.                                                                                                                                                                                                                                                                                                                                                        | Exibe atendimentos ordenados do mais recente para o mais antigo, com triagem colorida e Escala de Glasgow.                                                                                                            |
| **5**  | Mobile Android            | Abrir o app **MedicalField** no Expo Go e autenticar com `CRM-RS12345` / `123456`.                                                                                                                                                                                                                                                                                             | Sessão salva localmente no SQLite; cabeçalho exibe `● Online`.                                                                                                                                                        |
| **6**  | Mobile Android            | Na aba **Início**, tocar em **⬇ Receber Dados**.                                                                                                                                                                                                                                                                                                                               | Sincroniza medicamentos, pacientes, prontuários e atendimentos do Portal para o SQLite local; contadores são atualizados.                                                                                             |
| **7**  | Mobile Android            | Com status **● Online**, tocar em **+ Novo Atendimento**, escolher paciente existente, preencher triagem/Glasgow/sinais vitais/medicamentos e salvar.                                                                                                                                                                                                                          | Mensagem `Atendimento salvo e sincronizado.`; aba **Registros** exibe badge `Sync`.                                                                                                                                   |
| **8**  | Portal Web                | Na tela **Atendimentos**, clicar em **Atualizar**.                                                                                                                                                                                                                                                                                                                             | O atendimento recém-registrado no celular já aparece imediatamente na lista.                                                                                                                                          |
| **9**  | PostgreSQL (VM / DBeaver) | Inserir um novo medicamento diretamente no banco (SQL abaixo).                                                                                                                                                                                                                                                                                                                 | `INSERT 0 1` confirmado no PostgreSQL `medicalfield`.                                                                                                                                                                 |
| **10** | Portal Web                | Na tela **Cadastros → Medicamentos**, clicar em **Atualizar**.                                                                                                                                                                                                                                                                                                                 | O novo medicamento inserido manualmente no banco aparece na listagem do Portal.                                                                                                                                       |
| **11** | Mobile Android            | Na aba **Início**, tocar em **⬇ Receber Dados** e conferir **Registros → Meds**.                                                                                                                                                                                                                                                                                               | O novo medicamento é baixado para o SQLite local e fica disponível para seleção mesmo offline.                                                                                                                        |
| **12** | Mobile Android            | **Ativar Modo Offline** (switch `Offline` no topo ou Modo Avião no Android — cabeçalho fica vermelho). Tocar em **+ Novo Atendimento → + Novo**, preencher **Nova Pessoa** (Nome, CPF com máscara, Nascimento `DD-MM-AAAA`, E-mail, Telefone), **Novo Prontuário** (Tipo Sanguíneo, Alergias, Histórico) e **Atendimento** (incluindo o novo medicamento do Passo 9) e salvar. | Salvo no SQLite local com badge `Pendente`; **Fila de Envio** exibe `3 pendente(s)` (`PESSOA`, `PRONTUARIO`, `ATENDIMENTO`).                                                                                          |
| **13** | Portal Web                | Atualizar **Prontuários** e **Atendimentos** no Portal.                                                                                                                                                                                                                                                                                                                        | O paciente, prontuário e atendimento criados offline **ainda não** aparecem no Portal.                                                                                                                                |
| **14** | Mobile Android            | **Voltar para Online** (desativar switch `Offline` ou religar internet).                                                                                                                                                                                                                                                                                                       | O **Observer (`NetworkMonitor` → `SyncOutboxManager`)** dispara automaticamente o envio transacional da fila Outbox (`POST /api/core/sync`) e dos logs offline (`POST /api/logs/log`); fila zera para `Sincronizado`. |
| **15** | Portal Web                | Atualizar **Prontuários**, **Atendimentos** e **Auditoria** (filtrando por `Offline`).                                                                                                                                                                                                                                                                                         | Novo paciente, prontuário e atendimento **agora aparecem** no Portal, e os registros de trilha offline aparecem com badge roxo `OFFLINE` na Auditoria!                                                                |
| **16** | Portal Web                | Em **Atendimentos**, clicar em **PDF** no atendimento criado.                                                                                                                                                                                                                                                                                                                  | Baixa a **Ficha de Atendimento em PDF** formatada (ReportLab) gerada pela API Python.                                                                                                                                 |
| **17** | Portal Web                | Em **Atendimentos**, clicar em **E-mail**, confirmar o endereço destino e enviar.                                                                                                                                                                                                                                                                                              | Confirma envio SMTP e demonstra o e-mail recebido na caixa de entrada com o PDF da Ficha de Atendimento em anexo!                                                                                                     |

---

## Comando SQL Pronto para o Passo 9

Execute na VM (`univates@177.44.248.55`) ou via DBeaver no banco `medicalfield`:

```sql
INSERT INTO medicamentos (nome, principio_ativo, dosagem_padrao, contra_indicacoes)
VALUES (
    'Ondansetrona 4mg/2mL',
    'Cloridrato de Ondansetrona',
    '4 mg IV lento',
    'Hipersensibilidade ao fármaco e síndrome do QT longo congênito.'
);
```

Via terminal SSH na VM em uma linha:

```bash
PGPASSWORD=postgres psql -h localhost -U postgres -d medicalfield -c "INSERT INTO medicamentos (nome, principio_ativo, dosagem_padrao, contra_indicacoes) VALUES ('Ondansetrona 4mg/2mL', 'Cloridrato de Ondansetrona', '4 mg IV lento', 'Hipersensibilidade e QT longo congênito.');"
```

### Explicação dos patterns aplicados no projeto:

_Repository Pattern:_ Separa a lógica de negócio das consultas do banco, cria uma camada de abstração entre as regras de negócio (ou interface gráfica) e a fonte de dados. Assim serviços e telas manipulam os objetos sem saber os comandos do banco.

- Ex: backend-core-java/src/main/java/com/medicalfield/com/repository

_Strategy Pattern:_ Usado na lógica do online e offline, define uma mesma interface para 2 algoritmos e encapsula cada algoritmo em uma classe separada. Ou seja, 2 sistemas diferentes implementam a mesma interface e vão disputar entre eles, implementa a política Last-Write-Wins

- Ex: backend-core-java/src/main/java/com/medicalfield/com/pattern/strategy

_Observer Pattern:_ Existe um objeto observado (Subject) e vários ouvintes (Observers). Sempre que o Subject muda de estado, todos os Observers inscritos são notificados automaticamente via callback/evento.

- Ex:
  (Subject)mobile-client/src/patterns/NetworkMonitor.ts
  (Observer)mobile-client/src/patterns/SyncOutboxManager.ts

_Chain of Responsibility:_ Organiza o processamento de uma requisição em uma cadeia sequencial de elos. Cada elo executa sua tarefa específica e repassa a requisição para o próximo elo da cadeia — ou interrompe o fluxo imediatamente.

- Ex: Possui em todas APIs
  Java: /security/
  SecurityConfig(securityFilterChain())
  LgpdAuditFilter(doFilterInternal(), resolveProfissionalId(), extractClientIp())
  JwtAuthenticationFilter(doFilterInternal(), sendUnauthorized())

_Facade Pattern:_ Fornece uma interface simplificada e única de alto nível para um conjunto complexo de subsistemas, desacoplando os endpoints/clientes da orquestração interna de várias bibliotecas. O consumidor chama apenas um método de alto nível na fachada, sem precisar saber a ordem correta de chamada nem os detalhes internos das peças envolvidas.

- Ex:backend-docs-python/app/facade.py - Classe: FichaAtendimentoFacade

_Factory Method:_ Encapsula a lógica de criação de objetos em um método ou classe fábrica, decidindo qual instância ou variação concreta construir com base nos parâmetros recebidos. Em vez de espalhar blocos if/else ou switch pelo ClinicalService para montar cada tipo de protocolo, o serviço delega essa decisão à ProtocoloTriagemFactory, que devolve o protocolo adequado para o caso. Isso mantém a regra de criação centralizada e facilita adicionar novos protocolos clínicos sem alterar o fluxo principal de atendimento.

- Ex: backend-core-java/src/main/java/com/medicalfield/com/pattern/factory
