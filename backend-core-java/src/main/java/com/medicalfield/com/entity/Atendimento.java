package com.medicalfield.com.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "atendimentos")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Atendimento {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "prontuario_id", nullable = false)
    private Prontuario prontuario;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "profissional_id", nullable = false)
    private Profissional profissional;

    @Column(name = "escala_glasgow", nullable = false)
    private Integer escalaGlasgow;

    @Column(name = "protocolo_triagem", nullable = false, length = 100)
    private String protocoloTriagem;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "sinais_vitais", nullable = false, columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> sinaisVitais = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "medicamentos_aplicados", nullable = false, columnDefinition = "jsonb")
    @Builder.Default
    private List<Map<String, Object>> medicamentosAplicados = new ArrayList<>();

    @Column(name = "observacoes", columnDefinition = "TEXT")
    private String observacoes;

    @Column(name = "data_atendimento", nullable = false)
    private OffsetDateTime dataAtendimento;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        if (this.sinaisVitais == null) {
            this.sinaisVitais = new HashMap<>();
        }
        if (this.medicamentosAplicados == null) {
            this.medicamentosAplicados = new ArrayList<>();
        }
        if (this.dataAtendimento == null) {
            this.dataAtendimento = OffsetDateTime.now();
        }
        if (this.updatedAt == null) {
            this.updatedAt = OffsetDateTime.now();
        }
    }
}
