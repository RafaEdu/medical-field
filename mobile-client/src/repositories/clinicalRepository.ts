import { getDatabase } from '../database/sqlite';
import { apiClient, DEFAULT_API_BASE_URL } from '../services/apiClient';
import type {
  Atendimento,
  Medicamento,
  MedicamentoAplicado,
  OfflineAuditLog,
  OutboxEntityType,
  Pessoa,
  Profissional,
  Prontuario,
  SessionData,
  SinaisVitais,
  SyncOutboxItem,
  SyncPullResult,
} from '../types/models';
import { generateUuidV4 } from '../utils/uuid';

export interface RegistrarOcorrenciaInput {
  isOnline: boolean;
  profissional: Profissional;
  modoPaciente: 'NOVO' | 'EXISTENTE';
  prontuarioExistenteId?: string;
  novaPessoa?: {
    nome: string;
    cpf: string;
    data_nascimento?: string;
    email_contato?: string;
    telefone_contato?: string;
  };
  novoProntuario?: {
    tipo_sanguineo?: string;
    alergias?: string;
    historico_clinico?: string;
  };
  atendimento: {
    escala_glasgow: number;
    protocolo_triagem: string;
    sinais_vitais: SinaisVitais;
    medicamentos_aplicados: MedicamentoAplicado[];
    observacoes?: string;
  };
}

export interface RegistrarOcorrenciaOutcome {
  mode: 'ONLINE' | 'OFFLINE_QUEUE';
  pessoaId?: string;
  prontuarioId: string;
  atendimentoId: string;
  message: string;
}

export interface LocalStats {
  medicamentos: number;
  pessoas: number;
  prontuarios: number;
  atendimentos: number;
  pendingOutbox: number;
  pendingLogs: number;
}

/**
 * [PADRÃO DE PROJETO: REPOSITORY PATTERN — Mobile Offline-First]
 * - O que faz: Isola as telas React Native dos detalhes de persistência no SQLite
 *   local (`medicalfield_offline.db`) e das chamadas HTTP via `apiClient`.
 * - Como funciona: Decide de forma transparente entre envio imediato (`ONLINE`)
 *   ou gravação local com `synced = 0` + enfileiramento em `sync_outbox` e `logs_offline`.
 * - Onde é acionado no projeto:
 *   • UI Mobile: `App.tsx` (`refreshLocalData`), `OcorrenciaScreen.tsx` (`handleSubmit` -> `registrarOcorrencia`)
 *     e `HomeSyncScreen.tsx` (`handlePull` -> `pullFromServer`).
 *   • Observer Mobile: `SyncOutboxManager.ts` (`drainOutboxAndLogs`).
 *   • Outro lado (Backends): Consome `GET /api/core/sync/pull` e `POST /api/core/{pessoa,prontuario,atendimento}`
 *     na API Core Java (`SyncController.java` / `ClinicalService.java`).
 */
export class ClinicalRepository {
  // ===================== SESSÃO OFFLINE =====================

  async getSession(): Promise<SessionData | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{
      token: string;
      profissional_id: string;
      profissional_nome: string;
      profissional_registro: string;
      profissional_cargo: string;
      api_base_url: string;
      last_pull_at: string | null;
      last_push_at: string | null;
    }>('SELECT * FROM app_session WHERE id = 1');

    if (!row) return null;

    return {
      token: row.token,
      apiBaseUrl: row.api_base_url || DEFAULT_API_BASE_URL,
      lastPullAt: row.last_pull_at,
      lastPushAt: row.last_push_at,
      profissional: {
        id: row.profissional_id,
        nome: row.profissional_nome,
        registro: row.profissional_registro,
        cargo: row.profissional_cargo,
      },
    };
  }

  async saveSession(session: SessionData): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      `
      INSERT INTO app_session (
        id, token, profissional_id, profissional_nome,
        profissional_registro, profissional_cargo, api_base_url,
        last_pull_at, last_push_at
      )
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        token = excluded.token,
        profissional_id = excluded.profissional_id,
        profissional_nome = excluded.profissional_nome,
        profissional_registro = excluded.profissional_registro,
        profissional_cargo = excluded.profissional_cargo,
        api_base_url = excluded.api_base_url
      `,
      [
        session.token,
        session.profissional.id,
        session.profissional.nome,
        session.profissional.registro,
        session.profissional.cargo,
        session.apiBaseUrl,
        session.lastPullAt ?? null,
        session.lastPushAt ?? null,
      ]
    );
  }

  async updateLastPull(isoDate: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('UPDATE app_session SET last_pull_at = ? WHERE id = 1', [
      isoDate,
    ]);
  }

  async updateLastPush(isoDate: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('UPDATE app_session SET last_push_at = ? WHERE id = 1', [
      isoDate,
    ]);
  }

  async clearSession(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM app_session WHERE id = 1');
  }

  // ===================== CONSULTAS LOCAIS (SQLite) =====================

  async listMedicamentos(): Promise<Medicamento[]> {
    const db = await getDatabase();
    return db.getAllAsync<Medicamento>(
      'SELECT * FROM medicamentos ORDER BY nome ASC'
    );
  }

  async listPessoas(): Promise<Pessoa[]> {
    const db = await getDatabase();
    return db.getAllAsync<Pessoa>('SELECT * FROM pessoas ORDER BY nome ASC');
  }

  async listProntuarios(): Promise<Prontuario[]> {
    const db = await getDatabase();
    return db.getAllAsync<Prontuario>(`
      SELECT
        pr.id,
        pr.pessoa_id,
        pe.nome AS pessoa_nome,
        pe.cpf AS pessoa_cpf,
        pr.tipo_sanguineo,
        pr.alergias,
        pr.historico_clinico,
        pr.updated_at,
        pr.synced
      FROM prontuarios pr
      LEFT JOIN pessoas pe ON pe.id = pr.pessoa_id
      ORDER BY pr.updated_at DESC
    `);
  }

  async listAtendimentos(): Promise<Atendimento[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{
      id: string;
      prontuario_id: string;
      pessoa_id: string | null;
      pessoa_nome: string | null;
      profissional_id: string;
      profissional_nome: string | null;
      profissional_registro: string | null;
      escala_glasgow: number;
      protocolo_triagem: string;
      sinais_vitais: string;
      medicamentos_aplicados: string;
      observacoes: string | null;
      data_atendimento: string;
      updated_at: string;
      synced: number;
    }>(`
      SELECT
        a.id,
        a.prontuario_id,
        pr.pessoa_id AS pessoa_id,
        pe.nome AS pessoa_nome,
        a.profissional_id,
        a.profissional_nome,
        a.profissional_registro,
        a.escala_glasgow,
        a.protocolo_triagem,
        a.sinais_vitais,
        a.medicamentos_aplicados,
        a.observacoes,
        a.data_atendimento,
        a.updated_at,
        a.synced
      FROM atendimentos a
      LEFT JOIN prontuarios pr ON pr.id = a.prontuario_id
      LEFT JOIN pessoas pe ON pe.id = pr.pessoa_id
      ORDER BY a.data_atendimento DESC
    `);

    return rows.map((row) => ({
      ...row,
      sinais_vitais: safeJsonParse<SinaisVitais>(row.sinais_vitais, {}),
      medicamentos_aplicados: safeJsonParse<MedicamentoAplicado[]>(
        row.medicamentos_aplicados,
        []
      ),
    }));
  }

  async listOutbox(): Promise<SyncOutboxItem[]> {
    const db = await getDatabase();
    return db.getAllAsync<SyncOutboxItem>(
      'SELECT * FROM sync_outbox ORDER BY created_at ASC'
    );
  }

  async listPendingOfflineLogs(): Promise<OfflineAuditLog[]> {
    const db = await getDatabase();
    return db.getAllAsync<OfflineAuditLog>(
      'SELECT * FROM logs_offline WHERE synced = 0 ORDER BY data_hora ASC'
    );
  }

  async getLocalStats(): Promise<LocalStats> {
    const db = await getDatabase();
    const [meds, pessoas, pronts, atends, outbox, logs] = await Promise.all([
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM medicamentos'),
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM pessoas'),
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM prontuarios'),
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM atendimentos'),
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM sync_outbox'),
      db.getFirstAsync<{ c: number }>(
        'SELECT COUNT(*) AS c FROM logs_offline WHERE synced = 0'
      ),
    ]);

    return {
      medicamentos: meds?.c ?? 0,
      pessoas: pessoas?.c ?? 0,
      prontuarios: pronts?.c ?? 0,
      atendimentos: atends?.c ?? 0,
      pendingOutbox: outbox?.c ?? 0,
      pendingLogs: logs?.c ?? 0,
    };
  }

  // ===================== PULL (PORTAL -> SQLITE LOCAL) =====================

  async pullFromServer(): Promise<SyncPullResult> {
    const data = await apiClient.pullAll();
    const db = await getDatabase();

    await db.withTransactionAsync(async () => {
      // Medicamentos são tabela de referência controlada pelo servidor
      await db.runAsync('DELETE FROM medicamentos');
      for (const m of data.medicamentos) {
        await db.runAsync(
          `
          INSERT INTO medicamentos (id, nome, principio_ativo, dosagem_padrao, contra_indicacoes, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
          `,
          [
            m.id,
            m.nome,
            m.principio_ativo,
            m.dosagem_padrao,
            m.contra_indicacoes ?? null,
            m.updated_at,
          ]
        );
      }

      // Pessoas: preserva registros locais ainda não sincronizados (synced = 0)
      for (const p of data.pessoas) {
        await db.runAsync(
          `
          INSERT INTO pessoas (id, nome, cpf, data_nascimento, email_contato, telefone_contato, updated_at, synced)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1)
          ON CONFLICT(id) DO UPDATE SET
            nome = excluded.nome,
            cpf = excluded.cpf,
            data_nascimento = excluded.data_nascimento,
            email_contato = excluded.email_contato,
            telefone_contato = excluded.telefone_contato,
            updated_at = excluded.updated_at,
            synced = 1
          WHERE pessoas.synced = 1
          `,
          [
            p.id,
            p.nome,
            p.cpf,
            p.data_nascimento ?? null,
            p.email_contato ?? null,
            p.telefone_contato ?? null,
            p.updated_at,
          ]
        );
      }

      // Prontuários
      for (const pr of data.prontuarios) {
        await db.runAsync(
          `
          INSERT INTO prontuarios (id, pessoa_id, tipo_sanguineo, alergias, historico_clinico, updated_at, synced)
          VALUES (?, ?, ?, ?, ?, ?, 1)
          ON CONFLICT(id) DO UPDATE SET
            pessoa_id = excluded.pessoa_id,
            tipo_sanguineo = excluded.tipo_sanguineo,
            alergias = excluded.alergias,
            historico_clinico = excluded.historico_clinico,
            updated_at = excluded.updated_at,
            synced = 1
          WHERE prontuarios.synced = 1
          `,
          [
            pr.id,
            pr.pessoa_id,
            pr.tipo_sanguineo ?? null,
            pr.alergias ?? null,
            pr.historico_clinico ?? null,
            pr.updated_at,
          ]
        );
      }

      // Atendimentos
      for (const a of data.atendimentos) {
        await db.runAsync(
          `
          INSERT INTO atendimentos (
            id, prontuario_id, profissional_id, profissional_nome, profissional_registro,
            escala_glasgow, protocolo_triagem, sinais_vitais, medicamentos_aplicados,
            observacoes, data_atendimento, updated_at, synced
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
          ON CONFLICT(id) DO UPDATE SET
            prontuario_id = excluded.prontuario_id,
            profissional_id = excluded.profissional_id,
            profissional_nome = excluded.profissional_nome,
            profissional_registro = excluded.profissional_registro,
            escala_glasgow = excluded.escala_glasgow,
            protocolo_triagem = excluded.protocolo_triagem,
            sinais_vitais = excluded.sinais_vitais,
            medicamentos_aplicados = excluded.medicamentos_aplicados,
            observacoes = excluded.observacoes,
            data_atendimento = excluded.data_atendimento,
            updated_at = excluded.updated_at,
            synced = 1
          WHERE atendimentos.synced = 1
          `,
          [
            a.id,
            a.prontuario_id,
            a.profissional_id,
            a.profissional_nome ?? null,
            a.profissional_registro ?? null,
            a.escala_glasgow,
            a.protocolo_triagem,
            JSON.stringify(a.sinais_vitais ?? {}),
            JSON.stringify(a.medicamentos_aplicados ?? []),
            a.observacoes ?? null,
            a.data_atendimento,
            a.updated_at,
          ]
        );
      }
    });

    const nowIso = data.server_time || new Date().toISOString();
    await this.updateLastPull(nowIso);

    return {
      medicamentos: data.medicamentos.length,
      pessoas: data.pessoas.length,
      prontuarios: data.prontuarios.length,
      atendimentos: data.atendimentos.length,
      serverTime: nowIso,
    };
  }

  // ===================== REGISTRO DE OCORRÊNCIA (ONLINE OU OFFLINE) =====================

  async registrarOcorrencia(
    input: RegistrarOcorrenciaInput
  ): Promise<RegistrarOcorrenciaOutcome> {
    const startMs = Date.now();
    const nowIso = new Date().toISOString();

    let pessoaObj: Pessoa | null = null;
    let prontuarioObj: Prontuario | null = null;
    let prontuarioId = input.prontuarioExistenteId ?? '';

    if (input.modoPaciente === 'NOVO') {
      if (!input.novaPessoa?.nome?.trim() || !input.novaPessoa?.cpf?.trim()) {
        throw new Error('Informe nome e CPF do paciente.');
      }

      const newPessoaId = generateUuidV4();
      pessoaObj = {
        id: newPessoaId,
        nome: input.novaPessoa.nome.trim(),
        cpf: input.novaPessoa.cpf.trim(),
        data_nascimento: input.novaPessoa.data_nascimento?.trim() || null,
        email_contato: input.novaPessoa.email_contato?.trim() || null,
        telefone_contato: input.novaPessoa.telefone_contato?.trim() || null,
        updated_at: nowIso,
        synced: 0,
      };

      const newProntuarioId = generateUuidV4();
      prontuarioObj = {
        id: newProntuarioId,
        pessoa_id: newPessoaId,
        pessoa_nome: pessoaObj.nome,
        pessoa_cpf: pessoaObj.cpf,
        tipo_sanguineo: input.novoProntuario?.tipo_sanguineo?.trim() || null,
        alergias: input.novoProntuario?.alergias?.trim() || null,
        historico_clinico:
          input.novoProntuario?.historico_clinico?.trim() || null,
        updated_at: nowIso,
        synced: 0,
      };
      prontuarioId = newProntuarioId;
    } else if (!prontuarioId) {
      throw new Error('Selecione um prontuário existente ou crie um novo paciente.');
    }

    const atendimentoObj: Atendimento = {
      id: generateUuidV4(),
      prontuario_id: prontuarioId,
      profissional_id: input.profissional.id,
      profissional_nome: input.profissional.nome,
      profissional_registro: input.profissional.registro,
      escala_glasgow: input.atendimento.escala_glasgow,
      protocolo_triagem: input.atendimento.protocolo_triagem,
      sinais_vitais: input.atendimento.sinais_vitais,
      medicamentos_aplicados: input.atendimento.medicamentos_aplicados,
      observacoes: input.atendimento.observacoes?.trim() || null,
      data_atendimento: nowIso,
      updated_at: nowIso,
      synced: 0,
    };

    // 1) Se ONLINE, tenta envio imediato ao servidor + espelho local com synced = 1
    if (input.isOnline) {
      try {
        if (pessoaObj) {
          const savedPessoa = await apiClient.createPessoa(pessoaObj);
          pessoaObj = { ...savedPessoa, synced: 1 };
          if (prontuarioObj) {
            prontuarioObj.pessoa_id = savedPessoa.id;
          }
        }
        if (prontuarioObj) {
          const savedProntuario = await apiClient.createProntuario(prontuarioObj);
          prontuarioObj = { ...savedProntuario, synced: 1 };
          atendimentoObj.prontuario_id = savedProntuario.id;
        }
        const savedAtendimento = await apiClient.createAtendimento(atendimentoObj);

        await this.persistLocalEntities(
          pessoaObj ? { ...pessoaObj, synced: 1 } : null,
          prontuarioObj ? { ...prontuarioObj, synced: 1 } : null,
          { ...savedAtendimento, synced: 1 }
        );

        return {
          mode: 'ONLINE',
          pessoaId: pessoaObj?.id,
          prontuarioId: atendimentoObj.prontuario_id,
          atendimentoId: savedAtendimento.id,
          message: 'Atendimento salvo e sincronizado.',
        };
      } catch (err) {
        // Se for erro de validação HTTP (4xx), propaga para o usuário corrigir
        const status = (err as { response?: { status?: number } })?.response
          ?.status;
        if (status && status >= 400 && status < 500 && status !== 408) {
          const serverMsg =
            (err as { response?: { data?: { message?: string } } })?.response
              ?.data?.message || 'Dados inválidos rejeitados pelo servidor.';
          throw new Error(serverMsg);
        }
        // Erro de rede/timeout -> fallback transparente para fila offline (nunca perde dados!)
      }
    }

    // 2) MODO OFFLINE: salva no SQLite (synced = 0) + enfileira em sync_outbox + grava logs_offline
    const elapsedMs = Math.max(1, Date.now() - startMs);
    await this.persistOfflineWithOutbox(
      pessoaObj,
      prontuarioObj,
      atendimentoObj,
      input.profissional.id,
      elapsedMs
    );

    return {
      mode: 'OFFLINE_QUEUE',
      pessoaId: pessoaObj?.id,
      prontuarioId: atendimentoObj.prontuario_id,
      atendimentoId: atendimentoObj.id,
      message: 'Salvo offline na fila de envio.',
    };
  }

  private async persistLocalEntities(
    pessoa: Pessoa | null,
    prontuario: Prontuario | null,
    atendimento: Atendimento
  ): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      if (pessoa) {
        await db.runAsync(
          `
          INSERT OR REPLACE INTO pessoas (
            id, nome, cpf, data_nascimento, email_contato, telefone_contato, updated_at, synced
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            pessoa.id,
            pessoa.nome,
            pessoa.cpf,
            pessoa.data_nascimento ?? null,
            pessoa.email_contato ?? null,
            pessoa.telefone_contato ?? null,
            pessoa.updated_at,
            pessoa.synced ?? 1,
          ]
        );
      }

      if (prontuario) {
        await db.runAsync(
          `
          INSERT OR REPLACE INTO prontuarios (
            id, pessoa_id, tipo_sanguineo, alergias, historico_clinico, updated_at, synced
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `,
          [
            prontuario.id,
            prontuario.pessoa_id,
            prontuario.tipo_sanguineo ?? null,
            prontuario.alergias ?? null,
            prontuario.historico_clinico ?? null,
            prontuario.updated_at,
            prontuario.synced ?? 1,
          ]
        );
      }

      await db.runAsync(
        `
        INSERT OR REPLACE INTO atendimentos (
          id, prontuario_id, profissional_id, profissional_nome, profissional_registro,
          escala_glasgow, protocolo_triagem, sinais_vitais, medicamentos_aplicados,
          observacoes, data_atendimento, updated_at, synced
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          atendimento.id,
          atendimento.prontuario_id,
          atendimento.profissional_id,
          atendimento.profissional_nome ?? null,
          atendimento.profissional_registro ?? null,
          atendimento.escala_glasgow,
          atendimento.protocolo_triagem,
          JSON.stringify(atendimento.sinais_vitais ?? {}),
          JSON.stringify(atendimento.medicamentos_aplicados ?? []),
          atendimento.observacoes ?? null,
          atendimento.data_atendimento,
          atendimento.updated_at,
          atendimento.synced ?? 1,
        ]
      );
    });
  }

  private async persistOfflineWithOutbox(
    pessoa: Pessoa | null,
    prontuario: Prontuario | null,
    atendimento: Atendimento,
    profissionalId: string,
    elapsedMs: number
  ): Promise<void> {
    const db = await getDatabase();
    const baseTime = Date.now();

    await db.withTransactionAsync(async () => {
      if (pessoa) {
        await db.runAsync(
          `
          INSERT OR REPLACE INTO pessoas (
            id, nome, cpf, data_nascimento, email_contato, telefone_contato, updated_at, synced
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)
          `,
          [
            pessoa.id,
            pessoa.nome,
            pessoa.cpf,
            pessoa.data_nascimento ?? null,
            pessoa.email_contato ?? null,
            pessoa.telefone_contato ?? null,
            pessoa.updated_at,
          ]
        );

        await this.enqueueOutboxTx(
          db,
          'PESSOA',
          pessoa.id,
          pessoa,
          new Date(baseTime).toISOString()
        );
        await this.insertOfflineLogTx(
          db,
          profissionalId,
          'POST',
          '/offline/pessoa',
          201,
          elapsedMs,
          new Date(baseTime).toISOString()
        );
      }

      if (prontuario) {
        await db.runAsync(
          `
          INSERT OR REPLACE INTO prontuarios (
            id, pessoa_id, tipo_sanguineo, alergias, historico_clinico, updated_at, synced
          ) VALUES (?, ?, ?, ?, ?, ?, 0)
          `,
          [
            prontuario.id,
            prontuario.pessoa_id,
            prontuario.tipo_sanguineo ?? null,
            prontuario.alergias ?? null,
            prontuario.historico_clinico ?? null,
            prontuario.updated_at,
          ]
        );

        await this.enqueueOutboxTx(
          db,
          'PRONTUARIO',
          prontuario.id,
          prontuario,
          new Date(baseTime + 1).toISOString()
        );
        await this.insertOfflineLogTx(
          db,
          profissionalId,
          'POST',
          '/offline/prontuario',
          201,
          elapsedMs,
          new Date(baseTime + 1).toISOString()
        );
      }

      await db.runAsync(
        `
        INSERT OR REPLACE INTO atendimentos (
          id, prontuario_id, profissional_id, profissional_nome, profissional_registro,
          escala_glasgow, protocolo_triagem, sinais_vitais, medicamentos_aplicados,
          observacoes, data_atendimento, updated_at, synced
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        `,
        [
          atendimento.id,
          atendimento.prontuario_id,
          atendimento.profissional_id,
          atendimento.profissional_nome ?? null,
          atendimento.profissional_registro ?? null,
          atendimento.escala_glasgow,
          atendimento.protocolo_triagem,
          JSON.stringify(atendimento.sinais_vitais ?? {}),
          JSON.stringify(atendimento.medicamentos_aplicados ?? []),
          atendimento.observacoes ?? null,
          atendimento.data_atendimento,
          atendimento.updated_at,
        ]
      );

      await this.enqueueOutboxTx(
        db,
        'ATENDIMENTO',
        atendimento.id,
        atendimento,
        new Date(baseTime + 2).toISOString()
      );
      await this.insertOfflineLogTx(
        db,
        profissionalId,
        'POST',
        '/offline/atendimento',
        201,
        elapsedMs,
        new Date(baseTime + 2).toISOString()
      );
    });
  }

  private async enqueueOutboxTx(
    db: Awaited<ReturnType<typeof getDatabase>>,
    entityType: OutboxEntityType,
    entityId: string,
    payload: unknown,
    createdAt: string
  ): Promise<void> {
    await db.runAsync(
      `
      INSERT INTO sync_outbox (id, entity_type, entity_id, payload, created_at, attempts)
      VALUES (?, ?, ?, ?, ?, 0)
      `,
      [generateUuidV4(), entityType, entityId, JSON.stringify(payload), createdAt]
    );
  }

  private async insertOfflineLogTx(
    db: Awaited<ReturnType<typeof getDatabase>>,
    profissionalId: string,
    metodoHttp: string,
    rota: string,
    statusCode: number,
    tempoMs: number,
    dataHora: string
  ): Promise<void> {
    await db.runAsync(
      `
      INSERT INTO logs_offline (
        id, data_hora, ip_cliente, profissional_id,
        metodo_http, rota, status_code, tempo_processamento_ms, synced
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
      `,
      [
        generateUuidV4(),
        dataHora,
        'mobile-offline-device',
        profissionalId,
        metodoHttp,
        rota,
        statusCode,
        tempoMs,
      ]
    );
  }

  // ===================== MARCAÇÃO PÓS-SYNC (PUSH) =====================

  async markOutboxBatchSynced(items: SyncOutboxItem[]): Promise<void> {
    if (items.length === 0) return;
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      for (const item of items) {
        await db.runAsync('DELETE FROM sync_outbox WHERE id = ?', [item.id]);
        if (item.entity_type === 'PESSOA') {
          await db.runAsync('UPDATE pessoas SET synced = 1 WHERE id = ?', [
            item.entity_id,
          ]);
        } else if (item.entity_type === 'PRONTUARIO') {
          await db.runAsync('UPDATE prontuarios SET synced = 1 WHERE id = ?', [
            item.entity_id,
          ]);
        } else if (item.entity_type === 'ATENDIMENTO') {
          await db.runAsync('UPDATE atendimentos SET synced = 1 WHERE id = ?', [
            item.entity_id,
          ]);
        }
      }
    });
  }

  async markOutboxError(items: SyncOutboxItem[], errorMsg: string): Promise<void> {
    if (items.length === 0) return;
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      for (const item of items) {
        await db.runAsync(
          'UPDATE sync_outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?',
          [errorMsg.slice(0, 300), item.id]
        );
      }
    });
  }

  async markOfflineLogsSynced(logIds: string[]): Promise<void> {
    if (logIds.length === 0) return;
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      for (const id of logIds) {
        await db.runAsync('UPDATE logs_offline SET synced = 1 WHERE id = ?', [
          id,
        ]);
      }
    });
  }
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const clinicalRepository = new ClinicalRepository();
