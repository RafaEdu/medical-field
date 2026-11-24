package com.medicalfield.com.repository;

import com.medicalfield.com.entity.Medicamento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MedicamentoRepository extends JpaRepository<Medicamento, UUID> {
    List<Medicamento> findAllByOrderByNomeAsc();
}
