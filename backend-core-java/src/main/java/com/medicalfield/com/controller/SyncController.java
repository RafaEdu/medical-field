package com.medicalfield.com.controller;

import com.medicalfield.com.dto.SyncDtos;
import com.medicalfield.com.security.AuthenticatedProfessional;
import com.medicalfield.com.service.SyncService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/sync")
public class SyncController {

    private final SyncService syncService;

    public SyncController(SyncService syncService) {
        this.syncService = syncService;
    }

    @PostMapping
    public ResponseEntity<SyncDtos.SyncPushResponse> push(
            @RequestBody SyncDtos.SyncPushRequest request,
            @AuthenticationPrincipal AuthenticatedProfessional principal
    ) {
        UUID profId = principal != null ? principal.id() : null;
        return ResponseEntity.ok(syncService.syncPush(request, profId));
    }

    @GetMapping("/pull")
    public ResponseEntity<SyncDtos.SyncPullResponse> pull() {
        return ResponseEntity.ok(syncService.syncPull());
    }
}
