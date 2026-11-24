package com.medicalfield.com.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {}

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class LoginRequest {
        @NotBlank(message = "Campo 'registro' (CRM/COREN/ID) é obrigatório.")
        @JsonProperty("registro")
        private String registro;

        @NotBlank(message = "Campo 'senha' é obrigatório.")
        @JsonProperty("senha")
        @JsonAlias({"password"})
        private String senha;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ProfissionalDTO {
        @JsonProperty("id")
        private UUID id;

        @JsonProperty("nome")
        private String nome;

        @JsonProperty("registro")
        private String registro;

        @JsonProperty("cargo")
        private String cargo;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class LoginResponse {
        @JsonProperty("token")
        private String token;

        @JsonProperty("tipo")
        private String tipo;

        @JsonProperty("profissional")
        private ProfissionalDTO profissional;
    }
}
