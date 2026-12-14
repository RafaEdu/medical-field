package com.medicalfield.com.repository;

import com.medicalfield.com.entity.Prontuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * [PADRÃO DE PROJETO: REPOSITORY PATTERN — API Core Java]
 * - O que faz: Abstrai consultas e persistência de `Prontuario` (com `Pessoa` associada) no PostgreSQL.
 * - Onde é acionado no projeto:
 *   • Interno: `ClinicalService.java` (`listarProntuarios`, `buscarProntuarioPorId`, `salvarOuMesclarProntuario`).
 *   • Outro lado (Clientes): Portal Web (`coreApi.listProntuarios`) e App Mobile (`apiClient.createProntuario` e `syncPushBatch`).
 */
public interface ProntuarioRepository extends JpaRepository<Prontuario, UUID> {

    @Query("SELECT p FROM Prontuario p JOIN FETCH p.pessoa ORDER BY p.updatedAt DESC")
    List<Prontuario> findAllWithPessoa();

    @Query("SELECT p FROM Prontuario p JOIN FETCH p.pessoa WHERE p.id = :id")
    Optional<Prontuario> findByIdWithPessoa(@Param("id") UUID id);

    @Query("SELECT p FROM Prontuario p JOIN FETCH p.pessoa WHERE p.pessoa.id = :pessoaId ORDER BY p.updatedAt DESC")
    List<Prontuario> findByPessoaIdWithPessoa(@Param("pessoaId") UUID pessoaId);
}
