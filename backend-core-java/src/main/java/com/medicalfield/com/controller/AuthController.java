package com.medicalfield.com.controller;

import com.medicalfield.com.dto.AuthDtos;
import com.medicalfield.com.security.AuthenticatedProfessional;
import com.medicalfield.com.security.JwtAuthenticationFilter;
import com.medicalfield.com.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthDtos.LoginResponse> login(
            @Valid @RequestBody AuthDtos.LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthDtos.LoginResponse response = authService.login(request);
        if (response.getProfissional() != null) {
            httpRequest.setAttribute(
                    JwtAuthenticationFilter.ATTR_PROFISSIONAL_ID,
                    response.getProfissional().getId()
            );
        }
        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    public ResponseEntity<AuthDtos.ProfissionalDTO> me(
            @AuthenticationPrincipal AuthenticatedProfessional principal
    ) {
        return ResponseEntity.ok(AuthDtos.ProfissionalDTO.builder()
                .id(principal.id())
                .nome(principal.nome())
                .registro(principal.registro())
                .cargo(principal.cargo())
                .build());
    }
}
