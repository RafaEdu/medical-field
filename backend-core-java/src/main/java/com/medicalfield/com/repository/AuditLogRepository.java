package com.medicalfield.com.repository;

import com.medicalfield.com.entity.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/**
 * [PADRÃO DE PROJETO: REPOSITORY PATTERN — API Core Java]
 * - O que faz: Persiste trilhas de auditoria LGPD (`AuditLog`) geradas pelas requisições da API Core.
 * - Onde é acionado no projeto:
 *   • Interno: `LgpdAuditFilter.java` (`doFilterInternal`), ao final de cada requisição HTTP.
 *   • Outro lado (Consulta): Os registros gravados aqui são lidos pela API Node (`auditLogRepository.ts`) e exibidos no Portal Web (`AuditoriaPage.tsx`).
 */
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {
}
