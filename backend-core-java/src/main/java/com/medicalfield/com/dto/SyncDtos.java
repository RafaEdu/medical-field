package com.medicalfield.com.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

public final class SyncDtos {

    private SyncDtos() {}

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class SyncPushRequest {
        @JsonProperty("pessoas")
        @Builder.Default
        private List<PessoaDTO> pessoas = new ArrayList<>();

        @JsonProperty("prontuarios")
        @Builder.Default
        private List<ProntuarioDTO> prontuarios = new ArrayList<>();

        @JsonProperty("atendimentos")
        @Builder.Default
        private List<AtendimentoDTO> atendimentos = new ArrayList<>();
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class SyncEntitySummary {
        @JsonProperty("recebidos")
        private int recebidos;

        @JsonProperty("criados")
        private int criados;

        @JsonProperty("atualizados")
        private int atualizados;

        @JsonProperty("mantidos_servidor")
        private int mantidosServidor;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class SyncPushResponse {
        @JsonProperty("estrategia")
        private String estrategia;

        @JsonProperty("sincronizado_em")
        private OffsetDateTime sincronizadoEm;

        @JsonProperty("pessoas")
        private SyncEntitySummary pessoas;

        @JsonProperty("prontuarios")
        private SyncEntitySummary prontuarios;

        @JsonProperty("atendimentos")
        private SyncEntitySummary atendimentos;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class SyncPullResponse {
        @JsonProperty("server_time")
        private OffsetDateTime serverTime;

        @JsonProperty("medicamentos")
        private List<MedicamentoDTO> medicamentos;

        @JsonProperty("pessoas")
        private List<PessoaDTO> pessoas;

        @JsonProperty("prontuarios")
        private List<ProntuarioDTO> prontuarios;

        @JsonProperty("atendimentos")
        private List<AtendimentoDTO> atendimentos;
    }
}
