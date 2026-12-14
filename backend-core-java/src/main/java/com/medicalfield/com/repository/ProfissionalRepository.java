package com.medicalfield.com.repository;

import com.medicalfield.com.entity.Profissional;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

/**
 * [PADRÃO DE PROJETO: REPOSITORY PATTERN — API Core Java]
 * - O que faz: Isola a busca de `Profissional` por registro (`CRM`/`COREN`/`ID`) ou `UUID` no PostgreSQL.
 * - Onde é acionado no projeto:
 *   • Interno: `AuthService.java` (autenticação JWT), `PasswordMigrationInitializer.java` e `ClinicalService.java`.
 *   • Outro lado (Clientes): Login do Portal Web (`authApi.login`) e do App Mobile (`apiClient.login`).
 */
public interface ProfissionalRepository extends JpaRepository<Profissional, UUID> {
    Optional<Profissional> findByRegistroIgnoreCase(String registro);
}
