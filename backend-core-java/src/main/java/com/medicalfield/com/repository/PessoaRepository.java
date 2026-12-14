package com.medicalfield.com.repository;

import com.medicalfield.com.entity.Pessoa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * [PADRÃO DE PROJETO: REPOSITORY PATTERN — API Core Java]
 * - O que faz: Isola buscas por `UUID`/`CPF` e persistência de `Pessoa` no PostgreSQL.
 * - Onde é acionado no projeto:
 *   • Interno: `ClinicalService.java` (`listarPessoas`, `buscarPessoaPorId`, `salvarOuMesclarPessoa`).
 *   • Outro lado (Clientes): Portal Web (`coreApi.listPessoas`) e App Mobile (`apiClient.createPessoa` e `syncPushBatch`).
 */
public interface PessoaRepository extends JpaRepository<Pessoa, UUID> {
    Optional<Pessoa> findByCpf(String cpf);
    List<Pessoa> findAllByOrderByNomeAsc();
}
