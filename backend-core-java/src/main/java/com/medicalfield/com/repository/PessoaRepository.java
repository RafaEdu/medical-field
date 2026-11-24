package com.medicalfield.com.repository;

import com.medicalfield.com.entity.Pessoa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PessoaRepository extends JpaRepository<Pessoa, UUID> {
    Optional<Pessoa> findByCpf(String cpf);
    List<Pessoa> findAllByOrderByNomeAsc();
}
