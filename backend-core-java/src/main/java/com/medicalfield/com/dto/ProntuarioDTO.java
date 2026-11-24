package com.medicalfield.com.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProntuarioDTO {

    @JsonProperty("id")
    private UUID id;

    @NotNull(message = "Campo 'pessoa_id' é obrigatório.")
    @JsonProperty("pessoa_id")
    @JsonAlias("pessoaId")
    private UUID pessoaId;

    @JsonProperty("pessoa_nome")
    private String pessoaNome;

    @JsonProperty("pessoa_cpf")
    private String pessoaCpf;

    @JsonProperty("pessoa_email")
    private String pessoaEmail;

    @JsonProperty("tipo_sanguineo")
    @JsonAlias("tipoSanguineo")
    private String tipoSanguineo;

    @JsonProperty("alergias")
    private String alergias;

    @JsonProperty("historico_clinico")
    @JsonAlias("historicoClinico")
    private String historicoClinico;

    @JsonProperty("updated_at")
    @JsonAlias("updatedAt")
    private OffsetDateTime updatedAt;
}
