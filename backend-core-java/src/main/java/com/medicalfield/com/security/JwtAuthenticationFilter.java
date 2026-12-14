package com.medicalfield.com.security;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;

/**
 * [PADRÃO DE PROJETO: CHAIN OF RESPONSIBILITY — Elo 2: Autenticação JWT (API Core Java)]
 * - O que faz: Valida o cabeçalho `Authorization: Bearer <token>` (`HS256`) nas rotas protegidas.
 * - Como funciona:
 *   • Se válido: injeta `AuthenticatedProfessional` no `SecurityContextHolder` e segue a cadeia (`filterChain.doFilter`).
 *   • Se ausente/inválido/expirado: interrompe a cadeia imediatamente com `401 Unauthorized` (`sendUnauthorized`).
 * - Onde é acionado no outro lado do projeto:
 *   • Token emitido em `AuthService.java` (`POST /api/core/auth/login`) e anexado pelos interceptors Axios
 *     do Portal Web (`web-admin/src/services/api.ts`) e do App Mobile (`mobile-client/src/services/apiClient.ts`).
 */
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    public static final String ATTR_PROFISSIONAL_ID = "medicalfield.profissional_id";

    private static final Set<String> PUBLIC_PATHS = Set.of(
            "/health",
            "/auth/login"
    );

    private final JwtService jwtService;

    public JwtAuthenticationFilter(JwtService jwtService) {
        this.jwtService = jwtService;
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

        String path = request.getRequestURI();
        if (PUBLIC_PATHS.contains(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            sendUnauthorized(response, "Token Bearer ausente ou malformado.");
            return;
        }

        String token = authHeader.substring("Bearer ".length()).trim();
        if (token.isEmpty()) {
            sendUnauthorized(response, "Token JWT vazio.");
            return;
        }

        try {
            AuthenticatedProfessional principal = jwtService.parseAndValidate(token);
            request.setAttribute(ATTR_PROFISSIONAL_ID, principal.id());

            var authentication = new UsernamePasswordAuthenticationToken(
                    principal,
                    null,
                    List.of(new SimpleGrantedAuthority("ROLE_PROFISSIONAL"))
            );
            SecurityContextHolder.getContext().setAuthentication(authentication);
            filterChain.doFilter(request, response);
        } catch (ExpiredJwtException ex) {
            SecurityContextHolder.clearContext();
            sendUnauthorized(response, "Token JWT expirado.");
        } catch (JwtException | IllegalArgumentException ex) {
            SecurityContextHolder.clearContext();
            sendUnauthorized(response, "Token JWT inválido.");
        }
    }

    private void sendUnauthorized(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"Unauthorized\",\"message\":\"" + message + "\"}");
    }
}
