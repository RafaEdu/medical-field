package com.medicalfield.com.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MedicamentoDTO {

    @JsonProperty("id")
    private UUID id;

    @NotBlank(message = "Nome do medicamento é obrigatório.")
    @JsonProperty("nome")
    private String nome;

    @NotBlank(message = "Princípio ativo é obrigatório.")
    @JsonProperty("principio_ativo")
    @JsonAlias("principioAtivo")
    private String principioAtivo;

    @NotBlank(message = "Dosagem padrão é obrigatória.")
    @JsonProperty("dosagem_padrao")
    @JsonAlias("dosagemPadrao")
    private String dosagemPadrao;

    @JsonProperty("contra_indicacoes")
    @JsonAlias("contraIndicacoes")
    private String contraIndicacoes;

    @JsonProperty("updated_at")
    @JsonAlias("updatedAt")
    private OffsetDateTime updatedAt;
}
