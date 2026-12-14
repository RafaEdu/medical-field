package com.medicalfield.com.pattern.strategy;

import com.medicalfield.com.entity.Atendimento;
import com.medicalfield.com.entity.Pessoa;
import com.medicalfield.com.entity.Prontuario;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;

/**
 * [PADRÃO DE PROJETO: STRATEGY PATTERN — Estratégia Concreta (Last-Write-Wins)]
 * - O que faz: Implementa `SyncMergeStrategy` comparando o timestamp `updated_at`.
 * - Como funciona:
 *   • Se o `UUID` (ou `CPF` de `Pessoa`) não existe no PostgreSQL -> retorna `CREATED`.
 *   • Se já existe e o `updated_at` recebido é mais antigo que o do banco -> retorna `KEPT_SERVER`.
 *   • Se o `updated_at` recebido é mais recente ou igual -> atualiza campos e retorna `UPDATED`.
 * - Onde é acionado no projeto:
 *   • Interno: Injetado pelo Spring em `ClinicalService.java` e `SyncService.java`.
 *   • Outro lado (Mobile): O nome retornado por `getStrategyName()` (`"LAST_WRITE_WINS"`) volta no JSON de
 *     `POST /api/core/sync` e é lido em `SyncOutboxManager.ts` (`pushRes.estrategia`).
 */
@Component
public class LastWriteWinsStrategy implements SyncMergeStrategy {

    @Override
    public String getStrategyName() {
        return "LAST_WRITE_WINS";
    }

    @Override
    public boolean shouldApplyIncoming(OffsetDateTime existingUpdatedAt, OffsetDateTime incomingUpdatedAt) {
        if (existingUpdatedAt == null) {
            return true;
        }
        if (incomingUpdatedAt == null) {
            return false;
        }
        return !incomingUpdatedAt.isBefore(existingUpdatedAt);
    }

    @Override
    public MergeResult<Pessoa> resolvePessoa(Pessoa existing, Pessoa incoming) {
        if (existing == null) {
            if (incoming.getUpdatedAt() == null) {
                incoming.setUpdatedAt(OffsetDateTime.now());
            }
            return new MergeResult<>(incoming, MergeAction.CREATED);
        }

        if (!shouldApplyIncoming(existing.getUpdatedAt(), incoming.getUpdatedAt())) {
            return new MergeResult<>(existing, MergeAction.KEPT_SERVER);
        }

        existing.setNome(incoming.getNome());
        existing.setCpf(incoming.getCpf());
        existing.setDataNascimento(incoming.getDataNascimento());
        existing.setEmailContato(incoming.getEmailContato());
        existing.setTelefoneContato(incoming.getTelefoneContato());
        existing.setUpdatedAt(incoming.getUpdatedAt() != null ? incoming.getUpdatedAt() : OffsetDateTime.now());
        return new MergeResult<>(existing, MergeAction.UPDATED);
    }

    @Override
    public MergeResult<Prontuario> resolveProntuario(Prontuario existing, Prontuario incoming) {
        if (existing == null) {
            if (incoming.getUpdatedAt() == null) {
                incoming.setUpdatedAt(OffsetDateTime.now());
            }
            return new MergeResult<>(incoming, MergeAction.CREATED);
        }

        if (!shouldApplyIncoming(existing.getUpdatedAt(), incoming.getUpdatedAt())) {
            return new MergeResult<>(existing, MergeAction.KEPT_SERVER);
        }

        existing.setPessoa(incoming.getPessoa());
        existing.setTipoSanguineo(incoming.getTipoSanguineo());
        existing.setAlergias(incoming.getAlergias());
        existing.setHistoricoClinico(incoming.getHistoricoClinico());
        existing.setUpdatedAt(incoming.getUpdatedAt() != null ? incoming.getUpdatedAt() : OffsetDateTime.now());
        return new MergeResult<>(existing, MergeAction.UPDATED);
    }

    @Override
    public MergeResult<Atendimento> resolveAtendimento(Atendimento existing, Atendimento incoming) {
        if (existing == null) {
            if (incoming.getUpdatedAt() == null) {
                incoming.setUpdatedAt(OffsetDateTime.now());
            }
            if (incoming.getDataAtendimento() == null) {
                incoming.setDataAtendimento(OffsetDateTime.now());
            }
            return new MergeResult<>(incoming, MergeAction.CREATED);
        }

        if (!shouldApplyIncoming(existing.getUpdatedAt(), incoming.getUpdatedAt())) {
            return new MergeResult<>(existing, MergeAction.KEPT_SERVER);
        }

        existing.setProntuario(incoming.getProntuario());
        existing.setProfissional(incoming.getProfissional());
        existing.setEscalaGlasgow(incoming.getEscalaGlasgow());
        existing.setProtocoloTriagem(incoming.getProtocoloTriagem());
        existing.setSinaisVitais(incoming.getSinaisVitais());
        existing.setMedicamentosAplicados(incoming.getMedicamentosAplicados());
        existing.setObservacoes(incoming.getObservacoes());
        if (incoming.getDataAtendimento() != null) {
            existing.setDataAtendimento(incoming.getDataAtendimento());
        }
        existing.setUpdatedAt(incoming.getUpdatedAt() != null ? incoming.getUpdatedAt() : OffsetDateTime.now());
        return new MergeResult<>(existing, MergeAction.UPDATED);
    }
}
