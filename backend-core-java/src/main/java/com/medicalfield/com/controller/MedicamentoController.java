package com.medicalfield.com.controller;

import com.medicalfield.com.dto.MedicamentoDTO;
import com.medicalfield.com.service.ClinicalService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/medicamento")
public class MedicamentoController {

    private final ClinicalService clinicalService;

    public MedicamentoController(ClinicalService clinicalService) {
        this.clinicalService = clinicalService;
    }

    @GetMapping
    public ResponseEntity<List<MedicamentoDTO>> listar() {
        return ResponseEntity.ok(clinicalService.listarMedicamentos());
    }

    @PostMapping
    public ResponseEntity<MedicamentoDTO> criarOuAtualizar(@Valid @RequestBody MedicamentoDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(clinicalService.salvarMedicamento(dto));
    }
}
