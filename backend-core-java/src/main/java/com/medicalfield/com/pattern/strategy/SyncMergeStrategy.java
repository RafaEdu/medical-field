package com.medicalfield.com.pattern.strategy;

import com.medicalfield.com.entity.Atendimento;
import com.medicalfield.com.entity.Pessoa;
import com.medicalfield.com.entity.Prontuario;

import java.time.OffsetDateTime;

/**
 * [PADRÃO DE PROJETO: STRATEGY PATTERN — Contrato / Interface]
 * - O que faz: Define uma família intercambiável de algoritmos para resolução de
 *   conflitos e merge idempotente de registros offline (`CREATED`, `UPDATED` ou `KEPT_SERVER`).
 * - Implementação ativa: `LastWriteWinsStrategy.java`.
 * - Onde é acionado no projeto:
 *   • Interno (Contextos): `ClinicalService.java` (`salvarOuMesclarPessoa`, `salvarOuMesclarProntuario`,
 *     `salvarOuMesclarAtendimento`) e `SyncService.java` (`syncPush`).
 *   • Outro lado (Cliente Mobile): Disparado quando `SyncOutboxManager.ts` (`drainOutboxAndLogs`)
 *     chama `apiClient.syncPushBatch` (`POST /api/core/sync`), ou em criações diretas via `POST /api/core/*`.
 */
public interface SyncMergeStrategy {

    enum MergeAction {
        CREATED,
        UPDATED,
        KEPT_SERVER
    }

    record MergeResult<T>(T entity, MergeAction action) {}

    String getStrategyName();

    boolean shouldApplyIncoming(OffsetDateTime existingUpdatedAt, OffsetDateTime incomingUpdatedAt);

    MergeResult<Pessoa> resolvePessoa(Pessoa existing, Pessoa incoming);

    MergeResult<Prontuario> resolveProntuario(Prontuario existing, Prontuario incoming);

    MergeResult<Atendimento> resolveAtendimento(Atendimento existing, Atendimento incoming);
}
