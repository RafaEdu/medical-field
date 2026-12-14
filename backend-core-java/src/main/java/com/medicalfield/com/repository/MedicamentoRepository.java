package com.medicalfield.com.repository;

import com.medicalfield.com.entity.Medicamento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

/**
 * [PADRÃO DE PROJETO: REPOSITORY PATTERN — API Core Java]
 * - O que faz: Isola a leitura e cadastro do catálogo de `Medicamento` no PostgreSQL.
 * - Onde é acionado no projeto:
 *   • Interno: `ClinicalService.java` (`listarMedicamentos`, `salvarMedicamento`).
 *   • Outro lado (Clientes): Portal Web (`CadastrosPage.tsx` -> `coreApi.createMedicamento`) e Mobile (`pullFromServer`).
 */
public interface MedicamentoRepository extends JpaRepository<Medicamento, UUID> {
    List<Medicamento> findAllByOrderByNomeAsc();
}
