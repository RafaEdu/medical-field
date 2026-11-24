package com.medicalfield.com.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "audit_logs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditLog {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "data_hora", nullable = false)
    private OffsetDateTime dataHora;

    @Column(name = "ip_cliente", nullable = false, length = 100)
    private String ipCliente;

    @Column(name = "profissional_id")
    private UUID profissionalId;

    @Column(name = "metodo_http", nullable = false, length = 10)
    private String metodoHttp;

    @Column(name = "rota", nullable = false, length = 500)
    private String rota;

    @Column(name = "status_code", nullable = false)
    private Integer statusCode;

    @Column(name = "tempo_processamento_ms", nullable = false)
    private Integer tempoProcessamentoMs;

    @Column(name = "origem", nullable = false, length = 20)
    private String origem;

    @PrePersist
    public void prePersist() {
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        if (this.dataHora == null) {
            this.dataHora = OffsetDateTime.now();
        }
        if (this.origem == null) {
            this.origem = "ONLINE";
        }
    }
}
