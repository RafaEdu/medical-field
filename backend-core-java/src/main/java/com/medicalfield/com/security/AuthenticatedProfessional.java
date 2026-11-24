package com.medicalfield.com.security;

import java.util.UUID;

public record AuthenticatedProfessional(
        UUID id,
        String registro,
        String nome,
        String cargo
) {}
