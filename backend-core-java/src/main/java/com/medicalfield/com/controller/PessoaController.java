package com.medicalfield.com.controller;

import com.medicalfield.com.dto.PessoaDTO;
import com.medicalfield.com.pattern.strategy.SyncMergeStrategy;
import com.medicalfield.com.service.ClinicalService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/pessoa")
public class PessoaController {

    private final ClinicalService clinicalService;

    public PessoaController(ClinicalService clinicalService) {
        this.clinicalService = clinicalService;
    }

    @GetMapping
    public ResponseEntity<List<PessoaDTO>> listar() {
        return ResponseEntity.ok(clinicalService.listarPessoas());
    }

    @GetMapping("/{id}")
    public ResponseEntity<PessoaDTO> buscarPorId(@PathVariable UUID id) {
        return ResponseEntity.ok(clinicalService.buscarPessoaPorId(id));
    }

    @PostMapping
    public ResponseEntity<PessoaDTO> criarOuMesclar(@Valid @RequestBody PessoaDTO dto) {
        var outcome = clinicalService.salvarOuMesclarPessoa(dto);
        HttpStatus status = outcome.action() == SyncMergeStrategy.MergeAction.CREATED
                ? HttpStatus.CREATED
                : HttpStatus.OK;
        return ResponseEntity.status(status).body(outcome.dto());
    }
}
