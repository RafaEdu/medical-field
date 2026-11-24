package com.medicalfield.com.pattern.strategy;

import com.medicalfield.com.entity.Atendimento;
import com.medicalfield.com.entity.Pessoa;
import com.medicalfield.com.entity.Prontuario;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;

/**
 * Strategy Pattern (Implementação Concreta):
 * Last-Write-Wins baseada no carimbo temporal `updated_at`.
 * Garante idempotência: se o UUID já existir no PostgreSQL, compara `updated_at`
 * e só aplica atualização quando a versão recebida é mais recente ou igual.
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
