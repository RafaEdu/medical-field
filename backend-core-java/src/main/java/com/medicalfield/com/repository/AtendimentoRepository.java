package com.medicalfield.com.repository;

import com.medicalfield.com.entity.Atendimento;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * [PADRÃO DE PROJETO: REPOSITORY PATTERN — API Core Java]
 * - O que faz: Encapsula consultas JPQL (`JOIN FETCH`) da entidade `Atendimento` no PostgreSQL.
 * - Como funciona: Abstrai o acesso a dados via Spring Data JPA sem expor SQL na camada de serviço.
 * - Onde é acionado no projeto:
 *   • Interno: `ClinicalService.java` (`listarAtendimentos`, `buscarAtendimentoPorIdOuContexto`, `salvarOuMesclarAtendimento`).
 *   • Outro lado (Clientes): Acionado via `AtendimentoController` e `SyncController` pelo Portal Web
 *     (`web-admin/src/services/api.ts` -> `coreApi.listAtendimentos`) e pelo Mobile (`apiClient.ts` -> `createAtendimento`, `syncPushBatch`, `pullAll`).
 */
public interface AtendimentoRepository extends JpaRepository<Atendimento, UUID> {

    @Query("""
            SELECT a FROM Atendimento a
            JOIN FETCH a.prontuario pr
            JOIN FETCH pr.pessoa pe
            JOIN FETCH a.profissional prof
            ORDER BY a.dataAtendimento DESC
            """)
    List<Atendimento> findAllWithDetails();

    @Query("""
            SELECT a FROM Atendimento a
            JOIN FETCH a.prontuario pr
            JOIN FETCH pr.pessoa pe
            JOIN FETCH a.profissional prof
            WHERE a.id = :id
            """)
    Optional<Atendimento> findByIdWithDetails(@Param("id") UUID id);

    @Query("""
            SELECT a FROM Atendimento a
            JOIN FETCH a.prontuario pr
            JOIN FETCH pr.pessoa pe
            JOIN FETCH a.profissional prof
            WHERE pr.id = :prontuarioId
            ORDER BY a.dataAtendimento DESC
            """)
    List<Atendimento> findByProntuarioIdWithDetails(@Param("prontuarioId") UUID prontuarioId);

    @Query("""
            SELECT a FROM Atendimento a
            JOIN FETCH a.prontuario pr
            JOIN FETCH pr.pessoa pe
            JOIN FETCH a.profissional prof
            WHERE pe.id = :pessoaId
            ORDER BY a.dataAtendimento DESC
            """)
    List<Atendimento> findByPessoaIdWithDetails(@Param("pessoaId") UUID pessoaId);
}
