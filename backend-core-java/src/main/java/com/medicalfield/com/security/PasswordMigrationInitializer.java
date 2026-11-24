package com.medicalfield.com.security;

import com.medicalfield.com.entity.Profissional;
import com.medicalfield.com.repository.ProfissionalRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Garante que quaisquer senhas seed gravadas com fallback `{noop}` no init.sql
 * (quando `pgcrypto` não estiver disponível) sejam convertidas automaticamente para BCrypt.
 */
@Component
public class PasswordMigrationInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(PasswordMigrationInitializer.class);

    private final ProfissionalRepository profissionalRepository;
    private final PasswordEncoder passwordEncoder;

    public PasswordMigrationInitializer(
            ProfissionalRepository profissionalRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.profissionalRepository = profissionalRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        List<Profissional> profissionais = profissionalRepository.findAll();
        for (Profissional prof : profissionais) {
            String hash = prof.getSenhaHash();
            if (hash != null && hash.startsWith("{noop}")) {
                String rawPassword = hash.substring("{noop}".length());
                prof.setSenhaHash(passwordEncoder.encode(rawPassword));
                profissionalRepository.save(prof);
                log.info("Senha do profissional {} migrada automaticamente para BCrypt.", prof.getRegistro());
            }
        }
    }
}
