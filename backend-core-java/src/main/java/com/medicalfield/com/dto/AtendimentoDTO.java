package com.medicalfield.com.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AtendimentoDTO {

    @JsonProperty("id")
    private UUID id;

    @NotNull(message = "Campo 'prontuario_id' é obrigatório.")
    @JsonProperty("prontuario_id")
    @JsonAlias("prontuarioId")
    private UUID prontuarioId;

    @JsonProperty("pessoa_id")
    private UUID pessoaId;

    @JsonProperty("pessoa_nome")
    private String pessoaNome;

    @JsonProperty("pessoa_cpf")
    private String pessoaCpf;

    @JsonProperty("pessoa_email")
    private String pessoaEmail;

    @JsonProperty("profissional_id")
    @JsonAlias("profissionalId")
    private UUID profissionalId;

    @JsonProperty("profissional_nome")
    private String profissionalNome;

    @JsonProperty("profissional_registro")
    private String profissionalRegistro;

    @NotNull(message = "Campo 'escala_glasgow' é obrigatório.")
    @Min(value = 3, message = "Escala de Glasgow mínima é 3.")
    @Max(value = 15, message = "Escala de Glasgow máxima é 15.")
    @JsonProperty("escala_glasgow")
    @JsonAlias("escalaGlasgow")
    private Integer escalaGlasgow;

    @JsonProperty("nivel_glasgow")
    private String nivelGlasgow;

    @JsonProperty("protocolo_triagem")
    @JsonAlias("protocoloTriagem")
    private String protocoloTriagem;

    @JsonProperty("cor_triagem")
    private String corTriagem;

    @JsonProperty("prioridade_triagem")
    private String prioridadeTriagem;

    @JsonProperty("sinais_vitais")
    @JsonAlias("sinaisVitais")
    @Builder.Default
    private Map<String, Object> sinaisVitais = new HashMap<>();

    @JsonProperty("medicamentos_aplicados")
    @JsonAlias("medicamentosAplicados")
    @Builder.Default
    private List<Map<String, Object>> medicamentosAplicados = new ArrayList<>();

    @JsonProperty("observacoes")
    private String observacoes;

    @JsonProperty("data_atendimento")
    @JsonAlias("dataAtendimento")
    private OffsetDateTime dataAtendimento;

    @JsonProperty("updated_at")
    @JsonAlias("updatedAt")
    private OffsetDateTime updatedAt;
}
