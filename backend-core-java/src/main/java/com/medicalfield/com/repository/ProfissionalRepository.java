package com.medicalfield.com.repository;

import com.medicalfield.com.entity.Profissional;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ProfissionalRepository extends JpaRepository<Profissional, UUID> {
    Optional<Profissional> findByRegistroIgnoreCase(String registro);
}
