package com.medicalfield.com.service;

import com.medicalfield.com.dto.AuthDtos;
import com.medicalfield.com.entity.Profissional;
import com.medicalfield.com.repository.ProfissionalRepository;
import com.medicalfield.com.security.JwtService;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final ProfissionalRepository profissionalRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            ProfissionalRepository profissionalRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.profissionalRepository = profissionalRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public AuthDtos.LoginResponse login(AuthDtos.LoginRequest request) {
        Profissional profissional = profissionalRepository
                .findByRegistroIgnoreCase(request.getRegistro().trim())
                .orElseThrow(() -> new BadCredentialsException("Registro profissional ou senha inválidos."));

        String storedHash = profissional.getSenhaHash();
        boolean valid;
        if (storedHash != null && storedHash.startsWith("{noop}")) {
            valid = storedHash.substring("{noop}".length()).equals(request.getSenha());
        } else {
            valid = passwordEncoder.matches(request.getSenha(), storedHash);
        }

        if (!valid) {
            throw new BadCredentialsException("Registro profissional ou senha inválidos.");
        }

        String token = jwtService.generateToken(profissional);

        return AuthDtos.LoginResponse.builder()
                .token(token)
                .tipo("Bearer")
                .profissional(AuthDtos.ProfissionalDTO.builder()
                        .id(profissional.getId())
                        .nome(profissional.getNome())
                        .registro(profissional.getRegistro())
                        .cargo(profissional.getCargo())
                        .build())
                .build();
    }
}
