package com.medicalfield.com.service;

import com.medicalfield.com.dto.AtendimentoDTO;
import com.medicalfield.com.dto.MedicamentoDTO;
import com.medicalfield.com.dto.PessoaDTO;
import com.medicalfield.com.dto.ProntuarioDTO;
import com.medicalfield.com.entity.*;
import com.medicalfield.com.exception.ResourceNotFoundException;
import com.medicalfield.com.pattern.factory.ProtocoloTriagemFactory;
import com.medicalfield.com.pattern.strategy.SyncMergeStrategy;
import com.medicalfield.com.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

@Service
public class ClinicalService {

    public record UpsertOutcome<T>(T dto, SyncMergeStrategy.MergeAction action) {}

    private final MedicamentoRepository medicamentoRepository;
    private final PessoaRepository pessoaRepository;
    private final ProntuarioRepository prontuarioRepository;
    private final AtendimentoRepository atendimentoRepository;
    private final ProfissionalRepository profissionalRepository;
    private final SyncMergeStrategy syncMergeStrategy;
    private final ProtocoloTriagemFactory protocoloTriagemFactory;

    public ClinicalService(
            MedicamentoRepository medicamentoRepository,
            PessoaRepository pessoaRepository,
            ProntuarioRepository prontuarioRepository,
            AtendimentoRepository atendimentoRepository,
            ProfissionalRepository profissionalRepository,
            SyncMergeStrategy syncMergeStrategy,
            ProtocoloTriagemFactory protocoloTriagemFactory
    ) {
        this.medicamentoRepository = medicamentoRepository;
        this.pessoaRepository = pessoaRepository;
        this.prontuarioRepository = prontuarioRepository;
        this.atendimentoRepository = atendimentoRepository;
        this.profissionalRepository = profissionalRepository;
        this.syncMergeStrategy = syncMergeStrategy;
        this.protocoloTriagemFactory = protocoloTriagemFactory;
    }

    // ===================== MEDICAMENTOS =====================

    @Transactional(readOnly = true)
    public List<MedicamentoDTO> listarMedicamentos() {
        return medicamentoRepository.findAllByOrderByNomeAsc().stream()
                .map(this::toMedicamentoDTO)
                .toList();
    }

    @Transactional
    public MedicamentoDTO salvarMedicamento(MedicamentoDTO dto) {
        UUID id = dto.getId() != null ? dto.getId() : UUID.randomUUID();
        Medicamento entity = medicamentoRepository.findById(id)
                .orElseGet(() -> Medicamento.builder().id(id).build());
        entity.setNome(dto.getNome().trim());
        entity.setPrincipioAtivo(dto.getPrincipioAtivo().trim());
        entity.setDosagemPadrao(dto.getDosagemPadrao().trim());
        entity.setContraIndicacoes(dto.getContraIndicacoes());
        entity.setUpdatedAt(dto.getUpdatedAt() != null ? dto.getUpdatedAt() : OffsetDateTime.now());
        return toMedicamentoDTO(medicamentoRepository.save(entity));
    }

    // ===================== PESSOAS =====================

    @Transactional(readOnly = true)
    public List<PessoaDTO> listarPessoas() {
        return pessoaRepository.findAllByOrderByNomeAsc().stream()
                .map(this::toPessoaDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public PessoaDTO buscarPessoaPorId(UUID id) {
        Pessoa pessoa = pessoaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pessoa não encontrada: " + id));
        return toPessoaDTO(pessoa);
    }

    @Transactional
    public UpsertOutcome<PessoaDTO> salvarOuMesclarPessoa(PessoaDTO dto) {
        UUID incomingId = dto.getId() != null ? dto.getId() : UUID.randomUUID();
        String cpf = dto.getCpf().trim();

        Pessoa existing = pessoaRepository.findById(incomingId)
                .orElseGet(() -> pessoaRepository.findByCpf(cpf).orElse(null));

        Pessoa incoming = Pessoa.builder()
                .id(existing != null ? existing.getId() : incomingId)
                .nome(dto.getNome().trim())
                .cpf(cpf)
                .dataNascimento(dto.getDataNascimento())
                .emailContato(dto.getEmailContato())
                .telefoneContato(dto.getTelefoneContato())
                .updatedAt(dto.getUpdatedAt() != null ? dto.getUpdatedAt() : OffsetDateTime.now())
                .build();

        SyncMergeStrategy.MergeResult<Pessoa> result = syncMergeStrategy.resolvePessoa(existing, incoming);
        Pessoa saved = result.action() == SyncMergeStrategy.MergeAction.KEPT_SERVER
                ? result.entity()
                : pessoaRepository.saveAndFlush(result.entity());

        return new UpsertOutcome<>(toPessoaDTO(saved), result.action());
    }

    // ===================== PRONTUÁRIOS =====================

    @Transactional(readOnly = true)
    public List<ProntuarioDTO> listarProntuarios() {
        return prontuarioRepository.findAllWithPessoa().stream()
                .map(this::toProntuarioDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProntuarioDTO buscarProntuarioPorId(UUID id) {
        Optional<Prontuario> byId = prontuarioRepository.findByIdWithPessoa(id);
        if (byId.isPresent()) {
            return toProntuarioDTO(byId.get());
        }
        // Fallback: caso passem o UUID da pessoa em GET /prontuario/{id}
        List<Prontuario> byPessoa = prontuarioRepository.findByPessoaIdWithPessoa(id);
        if (!byPessoa.isEmpty()) {
            return toProntuarioDTO(byPessoa.get(0));
        }
        throw new ResourceNotFoundException("Prontuário não encontrado para o identificador: " + id);
    }

    @Transactional(readOnly = true)
    public List<ProntuarioDTO> listarProntuariosPorPessoa(UUID pessoaId) {
        return prontuarioRepository.findByPessoaIdWithPessoa(pessoaId).stream()
                .map(this::toProntuarioDTO)
                .toList();
    }

    @Transactional
    public UpsertOutcome<ProntuarioDTO> salvarOuMesclarProntuario(ProntuarioDTO dto) {
        Pessoa pessoa = pessoaRepository.findById(dto.getPessoaId())
                .orElseThrow(() -> new ResourceNotFoundException("Pessoa não encontrada para o prontuário: " + dto.getPessoaId()));

        UUID incomingId = dto.getId() != null ? dto.getId() : UUID.randomUUID();
        Prontuario existing = prontuarioRepository.findByIdWithPessoa(incomingId).orElse(null);

        Prontuario incoming = Prontuario.builder()
                .id(incomingId)
                .pessoa(pessoa)
                .tipoSanguineo(dto.getTipoSanguineo())
                .alergias(dto.getAlergias())
                .historicoClinico(dto.getHistoricoClinico())
                .updatedAt(dto.getUpdatedAt() != null ? dto.getUpdatedAt() : OffsetDateTime.now())
                .build();

        SyncMergeStrategy.MergeResult<Prontuario> result = syncMergeStrategy.resolveProntuario(existing, incoming);
        Prontuario saved = result.action() == SyncMergeStrategy.MergeAction.KEPT_SERVER
                ? result.entity()
                : prontuarioRepository.saveAndFlush(result.entity());

        return new UpsertOutcome<>(toProntuarioDTO(saved), result.action());
    }

    // ===================== ATENDIMENTOS =====================

    @Transactional(readOnly = true)
    public List<AtendimentoDTO> listarAtendimentos() {
        return atendimentoRepository.findAllWithDetails().stream()
                .map(this::toAtendimentoDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public Object buscarAtendimentoPorIdOuContexto(UUID id) {
        Optional<Atendimento> exact = atendimentoRepository.findByIdWithDetails(id);
        if (exact.isPresent()) {
            return toAtendimentoDTO(exact.get());
        }

        if (prontuarioRepository.existsById(id)) {
            return atendimentoRepository.findByProntuarioIdWithDetails(id).stream()
                    .map(this::toAtendimentoDTO)
                    .toList();
        }

        if (pessoaRepository.existsById(id)) {
            return atendimentoRepository.findByPessoaIdWithDetails(id).stream()
                    .map(this::toAtendimentoDTO)
                    .toList();
        }

        throw new ResourceNotFoundException("Nenhum atendimento, prontuário ou pessoa encontrado para: " + id);
    }

    @Transactional(readOnly = true)
    public List<AtendimentoDTO> listarAtendimentosPorProntuario(UUID prontuarioId) {
        return atendimentoRepository.findByProntuarioIdWithDetails(prontuarioId).stream()
                .map(this::toAtendimentoDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AtendimentoDTO> listarAtendimentosPorPessoa(UUID pessoaId) {
        return atendimentoRepository.findByPessoaIdWithDetails(pessoaId).stream()
                .map(this::toAtendimentoDTO)
                .toList();
    }

    @Transactional
    public UpsertOutcome<AtendimentoDTO> salvarOuMesclarAtendimento(AtendimentoDTO dto, UUID authenticatedProfissionalId) {
        Prontuario prontuario = prontuarioRepository.findByIdWithPessoa(dto.getProntuarioId())
                .orElseThrow(() -> new ResourceNotFoundException("Prontuário não encontrado: " + dto.getProntuarioId()));

        UUID profId = dto.getProfissionalId() != null ? dto.getProfissionalId() : authenticatedProfissionalId;
        if (profId == null) {
            throw new IllegalArgumentException("Campo 'profissional_id' não informado e não encontrado no token JWT.");
        }

        Profissional profissional = profissionalRepository.findById(profId)
                .orElseThrow(() -> new ResourceNotFoundException("Profissional não encontrado: " + profId));

        Map<String, Object> sinaisVitais = dto.getSinaisVitais() != null
                ? new HashMap<>(dto.getSinaisVitais())
                : new HashMap<>();
        List<Map<String, Object>> medicamentosAplicados = dto.getMedicamentosAplicados() != null
                ? new ArrayList<>(dto.getMedicamentosAplicados())
                : new ArrayList<>();

        // [FACTORY METHOD]: Aciona `ProtocoloTriagemFactory.avaliar` para fabricar a classificação Manchester/START + Glasgow
        var classificacao = protocoloTriagemFactory.avaliar(
                dto.getProtocoloTriagem(),
                dto.getEscalaGlasgow(),
                sinaisVitais
        );

        UUID incomingId = dto.getId() != null ? dto.getId() : UUID.randomUUID();
        Atendimento existing = atendimentoRepository.findByIdWithDetails(incomingId).orElse(null);

        Atendimento incoming = Atendimento.builder()
                .id(incomingId)
                .prontuario(prontuario)
                .profissional(profissional)
                .escalaGlasgow(dto.getEscalaGlasgow())
                .protocoloTriagem(classificacao.protocoloFormatado())
                .sinaisVitais(sinaisVitais)
                .medicamentosAplicados(medicamentosAplicados)
                .observacoes(dto.getObservacoes())
                .dataAtendimento(dto.getDataAtendimento() != null ? dto.getDataAtendimento() : OffsetDateTime.now())
                .updatedAt(dto.getUpdatedAt() != null ? dto.getUpdatedAt() : OffsetDateTime.now())
                .build();

        // [STRATEGY PATTERN + REPOSITORY PATTERN]: Resolve conflito via `SyncMergeStrategy` e persiste via `AtendimentoRepository`
        SyncMergeStrategy.MergeResult<Atendimento> result = syncMergeStrategy.resolveAtendimento(existing, incoming);
        Atendimento saved = result.action() == SyncMergeStrategy.MergeAction.KEPT_SERVER
                ? result.entity()
                : atendimentoRepository.save(result.entity());

        return new UpsertOutcome<>(toAtendimentoDTO(saved), result.action());
    }

    // ===================== MAPPERS (DTO BUILDER PATTERN) =====================

    public MedicamentoDTO toMedicamentoDTO(Medicamento entity) {
        return MedicamentoDTO.builder()
                .id(entity.getId())
                .nome(entity.getNome())
                .principioAtivo(entity.getPrincipioAtivo())
                .dosagemPadrao(entity.getDosagemPadrao())
                .contraIndicacoes(entity.getContraIndicacoes())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }

    public PessoaDTO toPessoaDTO(Pessoa entity) {
        return PessoaDTO.builder()
                .id(entity.getId())
                .nome(entity.getNome())
                .cpf(entity.getCpf())
                .dataNascimento(entity.getDataNascimento())
                .emailContato(entity.getEmailContato())
                .telefoneContato(entity.getTelefoneContato())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }

    public ProntuarioDTO toProntuarioDTO(Prontuario entity) {
        Pessoa p = entity.getPessoa();
        return ProntuarioDTO.builder()
                .id(entity.getId())
                .pessoaId(p != null ? p.getId() : null)
                .pessoaNome(p != null ? p.getNome() : null)
                .pessoaCpf(p != null ? p.getCpf() : null)
                .pessoaEmail(p != null ? p.getEmailContato() : null)
                .tipoSanguineo(entity.getTipoSanguineo())
                .alergias(entity.getAlergias())
                .historicoClinico(entity.getHistoricoClinico())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }

    public AtendimentoDTO toAtendimentoDTO(Atendimento entity) {
        Prontuario pr = entity.getProntuario();
        Pessoa pe = pr != null ? pr.getPessoa() : null;
        Profissional prof = entity.getProfissional();

        var triagem = protocoloTriagemFactory.avaliar(
                entity.getProtocoloTriagem(),
                entity.getEscalaGlasgow(),
                entity.getSinaisVitais()
        );

        return AtendimentoDTO.builder()
                .id(entity.getId())
                .prontuarioId(pr != null ? pr.getId() : null)
                .pessoaId(pe != null ? pe.getId() : null)
                .pessoaNome(pe != null ? pe.getNome() : null)
                .pessoaCpf(pe != null ? pe.getCpf() : null)
                .pessoaEmail(pe != null ? pe.getEmailContato() : null)
                .profissionalId(prof != null ? prof.getId() : null)
                .profissionalNome(prof != null ? prof.getNome() : null)
                .profissionalRegistro(prof != null ? prof.getRegistro() : null)
                .escalaGlasgow(entity.getEscalaGlasgow())
                .nivelGlasgow(triagem.nivelGlasgow())
                .protocoloTriagem(entity.getProtocoloTriagem())
                .corTriagem(triagem.cor())
                .prioridadeTriagem(triagem.prioridade())
                .sinaisVitais(entity.getSinaisVitais())
                .medicamentosAplicados(entity.getMedicamentosAplicados())
                .observacoes(entity.getObservacoes())
                .dataAtendimento(entity.getDataAtendimento())
                .updatedAt(entity.getUpdatedAt())
                .build();
    }
}
