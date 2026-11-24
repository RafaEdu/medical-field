package com.medicalfield.com.controller;

import com.medicalfield.com.dto.ProntuarioDTO;
import com.medicalfield.com.pattern.strategy.SyncMergeStrategy;
import com.medicalfield.com.service.ClinicalService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/prontuario")
public class ProntuarioController {

    private final ClinicalService clinicalService;

    public ProntuarioController(ClinicalService clinicalService) {
        this.clinicalService = clinicalService;
    }

    @GetMapping
    public ResponseEntity<List<ProntuarioDTO>> listar() {
        return ResponseEntity.ok(clinicalService.listarProntuarios());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProntuarioDTO> buscarPorId(@PathVariable UUID id) {
        return ResponseEntity.ok(clinicalService.buscarProntuarioPorId(id));
    }

    @GetMapping("/pessoa/{pessoaId}")
    public ResponseEntity<List<ProntuarioDTO>> listarPorPessoa(@PathVariable UUID pessoaId) {
        return ResponseEntity.ok(clinicalService.listarProntuariosPorPessoa(pessoaId));
    }

    @PostMapping
    public ResponseEntity<ProntuarioDTO> criarOuMesclar(@Valid @RequestBody ProntuarioDTO dto) {
        var outcome = clinicalService.salvarOuMesclarProntuario(dto);
        HttpStatus status = outcome.action() == SyncMergeStrategy.MergeAction.CREATED
                ? HttpStatus.CREATED
                : HttpStatus.OK;
        return ResponseEntity.status(status).body(outcome.dto());
    }
}
