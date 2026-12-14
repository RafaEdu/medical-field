package com.medicalfield.com.pattern.factory;

import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Map;

/**
 * [PADRÃO DE PROJETO: FACTORY METHOD — Fábrica de Classificação de Triagem Clínica]
 * - O que faz: Centraliza a criação do objeto imutável `TriagemClassification`
 *   (`protocoloFormatado`, `cor`, `prioridade` e `nivelGlasgow`).
 * - Como funciona:
 *   • Classifica a Escala de Coma de Glasgow (`3–8` Grave, `9–12` Moderado, `13–15` Leve).
 *   • Se o socorrista enviar apenas o protocolo base (`"MANCHESTER"` ou `"START"`) ou vazio,
 *     analisa automaticamente `glasgow` + sinais vitais (`spo2`, `fc`, `fr`) para fabricar a prioridade e cor.
 * - Onde é acionado no projeto:
 *   • Interno: `ClinicalService.java` em `salvarOuMesclarAtendimento()` (antes de persistir) e em `toAtendimentoDTO()` (ao montar resposta).
 *   • Outro lado (Clientes):
 *     - App Mobile: `OcorrenciaScreen.tsx` (`handleSubmit` -> `POST /api/core/atendimento`) ou lote offline (`POST /api/core/sync`).
 *     - Portal Web: `AtendimentosPage.tsx` e `ProntuariosPage.tsx` consomem `cor_triagem`, `prioridade_triagem` e `nivel_glasgow` gerados aqui.
 */
@Component
public class ProtocoloTriagemFactory {

    public record TriagemClassification(
            String protocoloFormatado,
            String cor,
            String prioridade,
            String nivelGlasgow
    ) {}

    public TriagemClassification avaliar(
            String protocoloInformado,
            Integer escalaGlasgow,
            Map<String, Object> sinaisVitais
    ) {
        int glasgow = escalaGlasgow != null ? Math.max(3, Math.min(15, escalaGlasgow)) : 15;
        String nivelGlasgow = classificarGlasgow(glasgow);

        String raw = protocoloInformado != null ? protocoloInformado.trim() : "";
        String upper = raw.toUpperCase(Locale.ROOT);

        // Caso o socorrista já tenha informado uma classificação completa (ex: "MANCHESTER - AMARELO (Urgente)")
        if (upper.contains("VERMELHO") || upper.contains("EMERGÊNCIA") || upper.contains("EMERGENCIA") || upper.contains("IMEDIATO")) {
            return new TriagemClassification(raw, "VERMELHO", "Emergência / Imediato", nivelGlasgow);
        }
        if (upper.contains("LARANJA") || upper.contains("MUITO URGENTE")) {
            return new TriagemClassification(raw, "LARANJA", "Muito Urgente", nivelGlasgow);
        }
        if (upper.contains("AMARELO") || upper.contains("URGENTE") || upper.contains("ATRASADO")) {
            return new TriagemClassification(raw, "AMARELO", "Urgente / Prioridade 2", nivelGlasgow);
        }
        if (upper.contains("VERDE") || upper.contains("POUCO URGENTE") || upper.contains("LEVE")) {
            return new TriagemClassification(raw, "VERDE", "Pouco Urgente / Leve", nivelGlasgow);
        }
        if (upper.contains("AZUL") || upper.contains("NÃO URGENTE") || upper.contains("NAO URGENTE")) {
            return new TriagemClassification(raw, "AZUL", "Não Urgente", nivelGlasgow);
        }
        if (upper.contains("PRETO") || upper.contains("EXPECTANTE") || upper.contains("OBITO") || upper.contains("ÓBITO")) {
            return new TriagemClassification(raw, "PRETO", "Expectante / Óbito", nivelGlasgow);
        }

        // Caso tenha informado apenas o protocolo base ("START" ou "MANCHESTER") ou vazio -> Factory calcula automaticamente
        Double spo2 = extractNumeric(sinaisVitais, "saturacao_o2", "spo2");
        Double fc = extractNumeric(sinaisVitais, "frequencia_cardiaca", "fc");
        Double fr = extractNumeric(sinaisVitais, "frequencia_respiratoria", "fr");

        boolean critico = glasgow <= 8
                || (spo2 != null && spo2 < 90.0)
                || (fr != null && (fr > 30.0 || fr < 10.0));

        boolean muitoUrgente = glasgow <= 12
                || (spo2 != null && spo2 < 94.0)
                || (fc != null && (fc > 130.0 || fc < 45.0));

        boolean urgente = glasgow <= 14
                || (fc != null && (fc > 105.0 || fc < 55.0));

        if (upper.startsWith("START")) {
            if (critico) {
                return new TriagemClassification("START - VERMELHO (Imediato)", "VERMELHO", "Imediato", nivelGlasgow);
            }
            if (muitoUrgente || urgente) {
                return new TriagemClassification("START - AMARELO (Atrasado)", "AMARELO", "Atrasado", nivelGlasgow);
            }
            return new TriagemClassification("START - VERDE (Leve)", "VERDE", "Leve", nivelGlasgow);
        }

        // Padrão Manchester
        if (critico) {
            return new TriagemClassification("MANCHESTER - VERMELHO (Emergência)", "VERMELHO", "Emergência (0 min)", nivelGlasgow);
        }
        if (muitoUrgente) {
            return new TriagemClassification("MANCHESTER - LARANJA (Muito Urgente)", "LARANJA", "Muito Urgente (10 min)", nivelGlasgow);
        }
        if (urgente) {
            return new TriagemClassification("MANCHESTER - AMARELO (Urgente)", "AMARELO", "Urgente (60 min)", nivelGlasgow);
        }
        return new TriagemClassification("MANCHESTER - VERDE (Pouco Urgente)", "VERDE", "Pouco Urgente (120 min)", nivelGlasgow);
    }

    public String classificarGlasgow(int glasgow) {
        if (glasgow <= 8) {
            return "Grave (3-8)";
        }
        if (glasgow <= 12) {
            return "Moderado (9-12)";
        }
        return "Leve (13-15)";
    }

    private Double extractNumeric(Map<String, Object> sinaisVitais, String... keys) {
        if (sinaisVitais == null) {
            return null;
        }
        for (String key : keys) {
            Object val = sinaisVitais.get(key);
            if (val instanceof Number number) {
                return number.doubleValue();
            }
            if (val instanceof String str) {
                try {
                    return Double.parseDouble(str.replace(",", ".").replaceAll("[^0-9.-]", ""));
                } catch (NumberFormatException ignored) {
                    // ignora valor não numérico
                }
            }
        }
        return null;
    }
}
