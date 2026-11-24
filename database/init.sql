-- =============================================================================
-- MedicalField — Schema Central PostgreSQL + Seed Inicial
-- Disciplina: 4815206 - Arquiteturas de Software (UNIVATES)
-- Banco de dados: medicalfield
-- Script idempotente: pode ser executado múltiplas vezes com segurança.
-- =============================================================================

-- =============================================================================
-- 1. TABELAS OBRIGATÓRIAS
-- =============================================================================

-- 1.1 Profissionais de Saúde (CRM, COREN ou ID de Socorrista)
CREATE TABLE IF NOT EXISTS profissionais (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(255) NOT NULL,
    registro VARCHAR(50) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    cargo VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 Medicamentos (Base de Apoio)
CREATE TABLE IF NOT EXISTS medicamentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(255) NOT NULL,
    principio_ativo VARCHAR(255) NOT NULL,
    dosagem_padrao VARCHAR(100) NOT NULL,
    contra_indicacoes TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.3 Pessoas / Pacientes (UUID v4 gerado pelo cliente offline ou default no servidor)
CREATE TABLE IF NOT EXISTS pessoas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(255) NOT NULL,
    cpf VARCHAR(20) NOT NULL UNIQUE,
    data_nascimento DATE,
    email_contato VARCHAR(255),
    telefone_contato VARCHAR(50),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.4 Prontuários (UUID v4 gerado pelo cliente offline ou default no servidor)
CREATE TABLE IF NOT EXISTS prontuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pessoa_id UUID NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
    tipo_sanguineo VARCHAR(10),
    alergias TEXT,
    historico_clinico TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.5 Atendimentos de Emergência (UUID v4 gerado pelo cliente offline ou default no servidor)
CREATE TABLE IF NOT EXISTS atendimentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prontuario_id UUID NOT NULL REFERENCES prontuarios(id) ON DELETE CASCADE,
    profissional_id UUID NOT NULL REFERENCES profissionais(id),
    escala_glasgow INTEGER NOT NULL CHECK (escala_glasgow >= 3 AND escala_glasgow <= 15),
    protocolo_triagem VARCHAR(100) NOT NULL,
    sinais_vitais JSONB NOT NULL DEFAULT '{}'::jsonb,
    medicamentos_aplicados JSONB NOT NULL DEFAULT '[]'::jsonb,
    observacoes TEXT,
    data_atendimento TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.6 Auditoria LGPD (Online nas 3 APIs + Ingestão de Logs Offline do Mobile)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    data_hora TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ip_cliente VARCHAR(100) NOT NULL,
    profissional_id UUID NULL,
    metodo_http VARCHAR(10) NOT NULL,
    rota VARCHAR(500) NOT NULL,
    status_code INTEGER NOT NULL,
    tempo_processamento_ms INTEGER NOT NULL,
    origem VARCHAR(20) NOT NULL DEFAULT 'ONLINE' CHECK (origem IN ('ONLINE', 'OFFLINE'))
);

-- =============================================================================
-- 2. ÍNDICES PARA CONSULTAS E AUDITORIA
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_prontuarios_pessoa_id
    ON prontuarios (pessoa_id);

CREATE INDEX IF NOT EXISTS idx_atendimentos_prontuario_id
    ON atendimentos (prontuario_id);

CREATE INDEX IF NOT EXISTS idx_atendimentos_profissional_id
    ON atendimentos (profissional_id);

CREATE INDEX IF NOT EXISTS idx_atendimentos_data_atendimento
    ON atendimentos (data_atendimento DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_data_hora
    ON audit_logs (data_hora DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_profissional_id
    ON audit_logs (profissional_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_origem
    ON audit_logs (origem);

-- =============================================================================
-- 3. SEED INICIAL (IDEMPOTENTE)
-- Senha padrão dos profissionais de teste: 123456
-- =============================================================================

DO $$
DECLARE
    v_senha_hash TEXT;
BEGIN
    BEGIN
        CREATE EXTENSION IF NOT EXISTS pgcrypto;
        v_senha_hash := crypt('123456', gen_salt('bf', 10));
    EXCEPTION WHEN OTHERS THEN
        -- Fallback caso postgresql-contrib/pgcrypto não esteja instalado;
        -- A API Java (Spring Security) converte automaticamente para BCrypt na inicialização.
        v_senha_hash := '{noop}123456';
    END;

    INSERT INTO profissionais (id, nome, registro, senha_hash, cargo)
    VALUES
        (
            '11111111-1111-4111-8111-111111111111',
            'Dra. Mariana Costa',
            'CRM-RS12345',
            v_senha_hash,
            'Médica Emergencista'
        ),
        (
            '22222222-2222-4222-8222-222222222222',
            'Enf. Lucas Ferreira',
            'COREN-RS9999',
            v_senha_hash,
            'Enfermeiro Socorrista'
        ),
        (
            '33333333-3333-4333-8333-333333333333',
            'Carlos Eduardo Silva',
            'SOC-001',
            v_senha_hash,
            'Socorrista SAMU'
        )
    ON CONFLICT (registro) DO NOTHING;
END $$;

-- 3.1 Medicamentos base de emergência
INSERT INTO medicamentos (id, nome, principio_ativo, dosagem_padrao, contra_indicacoes)
VALUES
    (
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
        'Adrenalina 1mg/mL',
        'Epinefrina',
        '1 mg IV a cada 3-5 min (PCR) / 0,3-0,5 mg IM (Anafilaxia)',
        'Sem contraindicação absoluta em parada cardiorrespiratória ou anafilaxia grave; cautela em hipertensão grave e arritmias.'
    ),
    (
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
        'Dipirona Sódica 500mg/mL',
        'Metamizol Sódico',
        '1 g (2 mL) IV diluído lento ou IM',
        'Hipersensibilidade a pirazolonas, discrasias sanguíneas, porfiria hepática aguda.'
    ),
    (
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
        'Sulfato de Morfina 10mg/mL',
        'Morfina',
        '2 a 4 mg IV lento titulado conforme dor',
        'Depressão respiratória grave, hipotensão severa, TCE grave sem via aérea garantida.'
    ),
    (
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
        'Amiodarona 50mg/mL',
        'Cloridrato de Amiodarona',
        '300 mg IV em bolus (PCR FV/TV sem pulso) ou 150 mg em 10 min',
        'Bradicardia sinusal severa, bloqueio AV de 2º ou 3º grau sem marcapasso, hipersensibilidade ao iodo.'
    ),
    (
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5',
        'Soro Fisiológico 0,9% 500mL',
        'Cloreto de Sódio 0,9%',
        '500 a 1000 mL IV conforme reposição volêmica',
        'Hipernatremia grave, retenção hídrica severa ou edema pulmonar agudo.'
    )
ON CONFLICT (id) DO NOTHING;

-- 3.2 Registro clínico inicial para validação imediata do Portal (Passos 2, 3 e 4 do Roteiro)
INSERT INTO pessoas (id, nome, cpf, data_nascimento, email_contato, telefone_contato)
VALUES
    (
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
        'João Pedro Almeida',
        '123.456.789-00',
        '1985-06-15',
        'joao.almeida@example.com',
        '(51) 99999-1010'
    )
ON CONFLICT (cpf) DO NOTHING;

INSERT INTO prontuarios (id, pessoa_id, tipo_sanguineo, alergias, historico_clinico)
VALUES
    (
        'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
        'O+',
        'Penicilina',
        'Hipertensão arterial sistêmica controlada com Losartana 50mg.'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO atendimentos (
    id,
    prontuario_id,
    profissional_id,
    escala_glasgow,
    protocolo_triagem,
    sinais_vitais,
    medicamentos_aplicados,
    observacoes,
    data_atendimento
)
VALUES
    (
        'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
        'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
        '11111111-1111-4111-8111-111111111111',
        14,
        'MANCHESTER - AMARELO (Urgente)',
        '{"pressao_arterial": "150/95 mmHg", "frequencia_cardiaca": 102, "saturacao_o2": 96, "temperatura": 36.8, "frequencia_respiratoria": 20, "glicemia": 112}'::jsonb,
        '[{"medicamento_id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", "nome": "Dipirona Sódica 500mg/mL", "dosagem": "1g IV diluído"}]'::jsonb,
        'Paciente atendido em rodovia BR-386 após colisão leve. Consciente, orientado, queixa de cefaleia e dor lombar leve. Estabilizado e encaminhado para avaliação hospitalar.',
        NOW() - INTERVAL '2 hours'
    )
ON CONFLICT (id) DO NOTHING;
