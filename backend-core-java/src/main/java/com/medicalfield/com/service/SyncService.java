package com.medicalfield.com.service;

import com.medicalfield.com.dto.AtendimentoDTO;
import com.medicalfield.com.dto.PessoaDTO;
import com.medicalfield.com.dto.ProntuarioDTO;
import com.medicalfield.com.dto.SyncDtos;
import com.medicalfield.com.pattern.strategy.SyncMergeStrategy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class SyncService {

    private final ClinicalService clinicalService;
    private final SyncMergeStrategy syncMergeStrategy;

    public SyncService(ClinicalService clinicalService, SyncMergeStrategy syncMergeStrategy) {
        this.clinicalService = clinicalService;
        this.syncMergeStrategy = syncMergeStrategy;
    }

    /**
     * [CONTEXTO DO STRATEGY PATTERN — Sincronização Offline -> Servidor]
     * - Recebe o lote da `sync_outbox` do Mobile (`POST /api/core/sync` via `SyncController.push`)
     *   em transação única (`Pessoas -> Prontuários -> Atendimentos`).
     * - Delega a resolução de conflitos ao `SyncMergeStrategy` (`LastWriteWinsStrategy`)
     *   através dos métodos `salvarOuMesclar*` de `ClinicalService`.
     * - Acionado no Mobile por: `SyncOutboxManager.ts` (`drainOutboxAndLogs` -> `apiClient.syncPushBatch`).
     */
    @Transactional
    public SyncDtos.SyncPushResponse syncPush(SyncDtos.SyncPushRequest request, UUID authenticatedProfissionalId) {
        List<PessoaDTO> pessoas = request.getPessoas() != null ? request.getPessoas() : List.of();
        List<ProntuarioDTO> prontuarios = request.getProntuarios() != null ? request.getProntuarios() : List.of();
        List<AtendimentoDTO> atendimentos = request.getAtendimentos() != null ? request.getAtendimentos() : List.of();

        int pCreated = 0, pUpdated = 0, pKept = 0;
        Map<UUID, UUID> pessoaIdRemap = new HashMap<>();

        for (PessoaDTO dto : pessoas) {
            UUID originalId = dto.getId();
            var outcome = clinicalService.salvarOuMesclarPessoa(dto);
            if (originalId != null && !originalId.equals(outcome.dto().getId())) {
                pessoaIdRemap.put(originalId, outcome.dto().getId());
            }
            switch (outcome.action()) {
                case CREATED -> pCreated++;
                case UPDATED -> pUpdated++;
                case KEPT_SERVER -> pKept++;
            }
        }

        int prCreated = 0, prUpdated = 0, prKept = 0;
        for (ProntuarioDTO dto : prontuarios) {
            if (dto.getPessoaId() != null && pessoaIdRemap.containsKey(dto.getPessoaId())) {
                dto.setPessoaId(pessoaIdRemap.get(dto.getPessoaId()));
            }
            var outcome = clinicalService.salvarOuMesclarProntuario(dto);
            switch (outcome.action()) {
                case CREATED -> prCreated++;
                case UPDATED -> prUpdated++;
                case KEPT_SERVER -> prKept++;
            }
        }

        int aCreated = 0, aUpdated = 0, aKept = 0;
        for (AtendimentoDTO dto : atendimentos) {
            var outcome = clinicalService.salvarOuMesclarAtendimento(dto, authenticatedProfissionalId);
            switch (outcome.action()) {
                case CREATED -> aCreated++;
                case UPDATED -> aUpdated++;
                case KEPT_SERVER -> aKept++;
            }
        }

        return SyncDtos.SyncPushResponse.builder()
                .estrategia(syncMergeStrategy.getStrategyName())
                .sincronizadoEm(OffsetDateTime.now())
                .pessoas(SyncDtos.SyncEntitySummary.builder()
                        .recebidos(pessoas.size())
                        .criados(pCreated)
                        .atualizados(pUpdated)
                        .mantidosServidor(pKept)
                        .build())
                .prontuarios(SyncDtos.SyncEntitySummary.builder()
                        .recebidos(prontuarios.size())
                        .criados(prCreated)
                        .atualizados(prUpdated)
                        .mantidosServidor(prKept)
                        .build())
                .atendimentos(SyncDtos.SyncEntitySummary.builder()
                        .recebidos(atendimentos.size())
                        .criados(aCreated)
                        .atualizados(aUpdated)
                        .mantidosServidor(aKept)
                        .build())
                .build();
    }

    @Transactional(readOnly = true)
    public SyncDtos.SyncPullResponse syncPull() {
        return SyncDtos.SyncPullResponse.builder()
                .serverTime(OffsetDateTime.now())
                .medicamentos(clinicalService.listarMedicamentos())
                .pessoas(clinicalService.listarPessoas())
                .prontuarios(clinicalService.listarProntuarios())
                .atendimentos(clinicalService.listarAtendimentos())
                .build();
    }
}
