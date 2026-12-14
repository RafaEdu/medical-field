package com.medicalfield.com.security;

import com.medicalfield.com.entity.AuditLog;
import com.medicalfield.com.repository.AuditLogRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * [PADRÃO DE PROJETO: CHAIN OF RESPONSIBILITY — Elo 1: Auditoria LGPD (API Core Java)]
 * - O que faz: Intercepta cada requisição HTTP, mede o tempo em ms, extrai o IP real repassado
 *   pelo Nginx (`X-Real-IP` / `X-Forwarded-For`), delega via `filterChain.doFilter()` e grava em `audit_logs` no `finally`.
 * - Onde aparece no outro lado do projeto:
 *   • Acionado por: qualquer chamada do Portal Web ou Mobile a `/api/core/*`.
 *   • Visualizado em: Portal Web (`AuditoriaPage.tsx` -> `GET /api/logs/log` na API Node.js).
 */
public class LgpdAuditFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(LgpdAuditFilter.class);

    private final AuditLogRepository auditLogRepository;

    public LgpdAuditFilter(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        long startNs = System.nanoTime();
        try {
            filterChain.doFilter(request, response);
        } finally {
            int elapsedMs = (int) Math.max(0L, Math.round((System.nanoTime() - startNs) / 1_000_000.0));
            UUID profissionalId = resolveProfissionalId(request);
            String clientIp = extractClientIp(request);
            String query = request.getQueryString();
            String fullRoute = "/api/core" + request.getRequestURI() + (query != null ? "?" + query : "");
            if (fullRoute.length() > 500) {
                fullRoute = fullRoute.substring(0, 500);
            }

            try {
                AuditLog entry = AuditLog.builder()
                        .id(UUID.randomUUID())
                        .dataHora(OffsetDateTime.now())
                        .ipCliente(clientIp)
                        .profissionalId(profissionalId)
                        .metodoHttp(request.getMethod().toUpperCase())
                        .rota(fullRoute)
                        .statusCode(response.getStatus())
                        .tempoProcessamentoMs(elapsedMs)
                        .origem("ONLINE")
                        .build();
                auditLogRepository.save(entry);
            } catch (Exception ex) {
                log.error("Falha ao persistir log de auditoria LGPD: {}", ex.getMessage());
            }
        }
    }

    private UUID resolveProfissionalId(HttpServletRequest request) {
        Object attr = request.getAttribute(JwtAuthenticationFilter.ATTR_PROFISSIONAL_ID);
        if (attr instanceof UUID uuid) {
            return uuid;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthenticatedProfessional prof) {
            return prof.id();
        }
        return null;
    }

    private String extractClientIp(HttpServletRequest request) {
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            return forwardedFor.split(",")[0].trim();
        }
        String remote = request.getRemoteAddr();
        return (remote != null && !remote.isBlank()) ? remote : "unknown";
    }
}
