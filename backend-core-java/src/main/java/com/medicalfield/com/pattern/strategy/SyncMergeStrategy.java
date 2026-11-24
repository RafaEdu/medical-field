package com.medicalfield.com.pattern.strategy;

import com.medicalfield.com.entity.Atendimento;
import com.medicalfield.com.entity.Pessoa;
import com.medicalfield.com.entity.Prontuario;

import java.time.OffsetDateTime;

/**
 * Strategy Pattern:
 * Define o contrato para algoritmos de resolução de conflitos e merge idempotente
 * durante a sincronização de dados clínicos offline -> servidor.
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
