package com.medicalfield.com.controller;

import com.medicalfield.com.dto.AtendimentoDTO;
import com.medicalfield.com.pattern.strategy.SyncMergeStrategy;
import com.medicalfield.com.security.AuthenticatedProfessional;
import com.medicalfield.com.service.ClinicalService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/atendimento")
public class AtendimentoController {

    private final ClinicalService clinicalService;

    public AtendimentoController(ClinicalService clinicalService) {
        this.clinicalService = clinicalService;
    }

    @GetMapping
    public ResponseEntity<List<AtendimentoDTO>> listar() {
        return ResponseEntity.ok(clinicalService.listarAtendimentos());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Object> buscarPorIdOuContexto(@PathVariable UUID id) {
        return ResponseEntity.ok(clinicalService.buscarAtendimentoPorIdOuContexto(id));
    }

    @GetMapping("/prontuario/{prontuarioId}")
    public ResponseEntity<List<AtendimentoDTO>> listarPorProntuario(@PathVariable UUID prontuarioId) {
        return ResponseEntity.ok(clinicalService.listarAtendimentosPorProntuario(prontuarioId));
    }

    @GetMapping("/pessoa/{pessoaId}")
    public ResponseEntity<List<AtendimentoDTO>> listarPorPessoa(@PathVariable UUID pessoaId) {
        return ResponseEntity.ok(clinicalService.listarAtendimentosPorPessoa(pessoaId));
    }

    @PostMapping
    public ResponseEntity<AtendimentoDTO> criarOuMesclar(
            @Valid @RequestBody AtendimentoDTO dto,
            @AuthenticationPrincipal AuthenticatedProfessional principal
    ) {
        UUID profId = principal != null ? principal.id() : null;
        var outcome = clinicalService.salvarOuMesclarAtendimento(dto, profId);
        HttpStatus status = outcome.action() == SyncMergeStrategy.MergeAction.CREATED
                ? HttpStatus.CREATED
                : HttpStatus.OK;
        return ResponseEntity.status(status).body(outcome.dto());
    }
}
