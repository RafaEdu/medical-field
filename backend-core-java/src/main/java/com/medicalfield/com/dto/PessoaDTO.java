package com.medicalfield.com.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PessoaDTO {

    @JsonProperty("id")
    private UUID id;

    @NotBlank(message = "Nome da pessoa é obrigatório.")
    @JsonProperty("nome")
    private String nome;

    @NotBlank(message = "CPF é obrigatório.")
    @JsonProperty("cpf")
    private String cpf;

    @JsonProperty("data_nascimento")
    @JsonAlias("dataNascimento")
    private LocalDate dataNascimento;

    @JsonProperty("email_contato")
    @JsonAlias("emailContato")
    private String emailContato;

    @JsonProperty("telefone_contato")
    @JsonAlias("telefoneContato")
    private String telefoneContato;

    @JsonProperty("updated_at")
    @JsonAlias("updatedAt")
    private OffsetDateTime updatedAt;
}
