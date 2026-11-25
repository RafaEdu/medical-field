import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { clinicalRepository } from '../repositories/clinicalRepository';
import type {
  Medicamento,
  MedicamentoAplicado,
  NetworkStatus,
  Profissional,
  Prontuario,
} from '../types/models';
import {
  formatCpf,
  formatDateBR,
  formatPhoneBR,
  isValidCpfFormat,
  isValidEmail,
  isValidName,
  onlyBloodPressure,
  onlyDecimal,
  onlyDigits,
  parseDateBRToIso,
} from '../utils/formatters';

const PROTOCOLOS_MANCHESTER = [
  { label: 'Vermelho', value: 'MANCHESTER - VERMELHO (Emergência)', color: '#DC2626' },
  { label: 'Laranja', value: 'MANCHESTER - LARANJA (Muito Urgente)', color: '#EA580C' },
  { label: 'Amarelo', value: 'MANCHESTER - AMARELO (Urgente)', color: '#CA8A04' },
  { label: 'Verde', value: 'MANCHESTER - VERDE (Pouco Urgente)', color: '#16A34A' },
];

const PROTOCOLOS_START = [
  { label: 'Vermelho', value: 'START - VERMELHO (Imediato)', color: '#DC2626' },
  { label: 'Amarelo', value: 'START - AMARELO (Atrasado)', color: '#CA8A04' },
  { label: 'Verde', value: 'START - VERDE (Leve)', color: '#16A34A' },
];

const TIPOS_SANGUINEOS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

interface OcorrenciaScreenProps {
  profissional: Profissional;
  networkStatus: NetworkStatus;
  prontuarios: Prontuario[];
  medicamentos: Medicamento[];
  onSaved: (message: string) => Promise<void>;
}

export function OcorrenciaScreen({
  profissional,
  networkStatus,
  prontuarios,
  medicamentos,
  onSaved,
}: OcorrenciaScreenProps) {
  const [modoPaciente, setModoPaciente] = useState<'EXISTENTE' | 'NOVO'>(
    prontuarios.length > 0 ? 'EXISTENTE' : 'NOVO'
  );
  const [selectedProntuarioId, setSelectedProntuarioId] = useState<string>(
    prontuarios[0]?.id ?? ''
  );

  // Novo Paciente + Prontuário
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [emailContato, setEmailContato] = useState('');
  const [telefoneContato, setTelefoneContato] = useState('');
  const [tipoSanguineo, setTipoSanguineo] = useState('O+');
  const [alergias, setAlergias] = useState('');
  const [historicoClinico, setHistoricoClinico] = useState('');

  // Triagem e Sinais Vitais
  const [sistemaTriagem, setSistemaTriagem] = useState<'MANCHESTER' | 'START'>(
    'MANCHESTER'
  );
  const [protocolo, setProtocolo] = useState(PROTOCOLOS_MANCHESTER[2].value);
  const [glasgow, setGlasgow] = useState('15');
  const [pa, setPa] = useState('120/80');
  const [fc, setFc] = useState('80');
  const [spo2, setSpo2] = useState('98');
  const [temp, setTemp] = useState('36.5');
  const [fr, setFr] = useState('18');
  const [glicemia, setGlicemia] = useState('');
  const [observacoes, setObservacoes] = useState('');

  const [selectedMeds, setSelectedMeds] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  const opcoesTriagem =
    sistemaTriagem === 'MANCHESTER' ? PROTOCOLOS_MANCHESTER : PROTOCOLOS_START;

  function switchSistema(sistema: 'MANCHESTER' | 'START') {
    setSistemaTriagem(sistema);
    setProtocolo(
      sistema === 'MANCHESTER'
        ? PROTOCOLOS_MANCHESTER[2].value
        : PROTOCOLOS_START[1].value
    );
  }

  function toggleMed(id: string) {
    setSelectedMeds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleSubmit() {
    // 1. Validação Paciente / Prontuário
    let isoBirthDate: string | undefined;

    if (modoPaciente === 'EXISTENTE') {
      if (!selectedProntuarioId) {
        Alert.alert('Validação', 'Selecione um paciente.');
        return;
      }
    } else {
      if (!isValidName(nome)) {
        Alert.alert('Validação', 'Informe um nome válido (somente texto).');
        return;
      }
      if (!isValidCpfFormat(cpf)) {
        Alert.alert('Validação', 'CPF deve conter 11 dígitos (000.000.000-00).');
        return;
      }

      const parsedDate = parseDateBRToIso(dataNascimento);
      if (parsedDate.error) {
        Alert.alert('Validação', parsedDate.error);
        return;
      }
      isoBirthDate = parsedDate.iso ?? undefined;

      if (emailContato.trim() && !isValidEmail(emailContato)) {
        Alert.alert('Validação', 'Informe um e-mail válido.');
        return;
      }

      const phoneDigits = onlyDigits(telefoneContato);
      if (phoneDigits.length > 0 && phoneDigits.length < 10) {
        Alert.alert('Validação', 'Telefone incompleto (informe DDD + número).');
        return;
      }
    }

    // 2. Validação Glasgow
    const parsedGlasgow = Number.parseInt(glasgow, 10);
    if (Number.isNaN(parsedGlasgow) || parsedGlasgow < 3 || parsedGlasgow > 15) {
      Alert.alert('Validação', 'Glasgow deve ser um número entre 3 e 15.');
      return;
    }

    // 3. Validação Sinais Vitais
    const sinais: Record<string, unknown> = {};

    if (pa.trim()) {
      if (!/^\d{2,3}\/\d{2,3}$/.test(pa.trim())) {
        Alert.alert('Validação', 'Pressão arterial deve seguir o formato 120/80.');
        return;
      }
      sinais.pressao_arterial = `${pa.trim()} mmHg`;
    }

    if (fc.trim()) {
      const n = Number.parseInt(fc, 10);
      if (Number.isNaN(n) || n < 1 || n > 300) {
        Alert.alert('Validação', 'Frequência cardíaca inválida (1 a 300 bpm).');
        return;
      }
      sinais.frequencia_cardiaca = n;
    }

    if (spo2.trim()) {
      const n = Number.parseInt(spo2, 10);
      if (Number.isNaN(n) || n < 1 || n > 100) {
        Alert.alert('Validação', 'Saturação O₂ deve estar entre 1% e 100%.');
        return;
      }
      sinais.saturacao_o2 = n;
    }

    if (temp.trim()) {
      const n = Number.parseFloat(temp.replace(',', '.'));
      if (Number.isNaN(n) || n < 25 || n > 45) {
        Alert.alert('Validação', 'Temperatura inválida (25.0°C a 45.0°C).');
        return;
      }
      sinais.temperatura = n;
    }

    if (fr.trim()) {
      const n = Number.parseInt(fr, 10);
      if (Number.isNaN(n) || n < 1 || n > 100) {
        Alert.alert('Validação', 'Frequência respiratória inválida (1 a 100).');
        return;
      }
      sinais.frequencia_respiratoria = n;
    }

    if (glicemia.trim()) {
      const n = Number.parseInt(glicemia, 10);
      if (Number.isNaN(n) || n < 1 || n > 1000) {
        Alert.alert('Validação', 'Glicemia inválida (1 a 1000 mg/dL).');
        return;
      }
      sinais.glicemia = n;
    }

    const medsAplicados: MedicamentoAplicado[] = medicamentos
      .filter((m) => selectedMeds[m.id])
      .map((m) => ({
        medicamento_id: m.id,
        nome: m.nome,
        dosagem: m.dosagem_padrao,
        horario: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      }));

    setSaving(true);
    try {
      const outcome = await clinicalRepository.registrarOcorrencia({
        isOnline: networkStatus.isOnline,
        profissional,
        modoPaciente,
        prontuarioExistenteId: selectedProntuarioId,
        novaPessoa:
          modoPaciente === 'NOVO'
            ? {
                nome: nome.trim(),
                cpf: formatCpf(cpf),
                data_nascimento: isoBirthDate,
                email_contato: emailContato.trim() || undefined,
                telefone_contato: telefoneContato.trim() || undefined,
              }
            : undefined,
        novoProntuario:
          modoPaciente === 'NOVO'
            ? {
                tipo_sanguineo: tipoSanguineo,
                alergias: alergias.trim() || undefined,
                historico_clinico: historicoClinico.trim() || undefined,
              }
            : undefined,
        atendimento: {
          escala_glasgow: parsedGlasgow,
          protocolo_triagem: protocolo,
          sinais_vitais: sinais,
          medicamentos_aplicados: medsAplicados,
          observacoes,
        },
      });

      setNome('');
      setCpf('');
      setDataNascimento('');
      setEmailContato('');
      setTelefoneContato('');
      setAlergias('');
      setHistoricoClinico('');
      setObservacoes('');
      setSelectedMeds({});

      await onSaved(outcome.message);
    } catch (err) {
      Alert.alert(
        'Erro',
        (err as Error)?.message || 'Não foi possível salvar.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Paciente */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Paciente</Text>
          <View style={styles.segmentRow}>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                modoPaciente === 'EXISTENTE' && styles.segmentActive,
              ]}
              onPress={() => setModoPaciente('EXISTENTE')}
            >
              <Text
                style={[
                  styles.segmentText,
                  modoPaciente === 'EXISTENTE' && styles.segmentTextActive,
                ]}
              >
                Existente
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                modoPaciente === 'NOVO' && styles.segmentActive,
              ]}
              onPress={() => setModoPaciente('NOVO')}
            >
              <Text
                style={[
                  styles.segmentText,
                  modoPaciente === 'NOVO' && styles.segmentTextActive,
                ]}
              >
                + Novo
              </Text>
            </TouchableOpacity>
          </View>

          {modoPaciente === 'EXISTENTE' ? (
            <View style={{ marginTop: 10 }}>
              {prontuarios.length === 0 ? (
                <Text style={styles.emptyText}>
                  Nenhum paciente local. Receba dados ou cadastre um novo.
                </Text>
              ) : (
                prontuarios.map((pr) => {
                  const active = selectedProntuarioId === pr.id;
                  return (
                    <TouchableOpacity
                      key={pr.id}
                      style={[
                        styles.selectRow,
                        active && styles.selectRowActive,
                      ]}
                      onPress={() => setSelectedProntuarioId(pr.id)}
                    >
                      <Text
                        style={[
                          styles.selectTitle,
                          active && styles.selectTitleActive,
                        ]}
                      >
                        {pr.pessoa_nome || 'Paciente'}
                      </Text>
                      <Text style={styles.selectSub}>
                        {pr.pessoa_cpf || '—'} • {pr.tipo_sanguineo || '—'}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          ) : (
            <View style={{ marginTop: 6 }}>
              <Text style={styles.label}>Nome *</Text>
              <TextInput
                style={styles.input}
                placeholder="Nome completo"
                autoCapitalize="words"
                value={nome}
                onChangeText={(txt) =>
                  setNome(txt.replace(/[^a-zA-ZÀ-ÿ\s'.-]/g, ''))
                }
              />

              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Text style={styles.label}>CPF *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="000.000.000-00"
                    keyboardType="number-pad"
                    maxLength={14}
                    value={cpf}
                    onChangeText={(txt) => setCpf(formatCpf(txt))}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Nascimento</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="DD-MM-AAAA"
                    keyboardType="number-pad"
                    maxLength={10}
                    value={dataNascimento}
                    onChangeText={(txt) => setDataNascimento(formatDateBR(txt))}
                  />
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Text style={styles.label}>E-mail</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="email@exemplo.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={emailContato}
                    onChangeText={setEmailContato}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Telefone</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="(51) 99999-0000"
                    keyboardType="phone-pad"
                    maxLength={15}
                    value={telefoneContato}
                    onChangeText={(txt) => setTelefoneContato(formatPhoneBR(txt))}
                  />
                </View>
              </View>

              <Text style={styles.label}>Tipo Sanguíneo</Text>
              <View style={styles.chipsWrap}>
                {TIPOS_SANGUINEOS.map((ts) => (
                  <TouchableOpacity
                    key={ts}
                    style={[
                      styles.chip,
                      tipoSanguineo === ts && styles.chipActive,
                    ]}
                    onPress={() => setTipoSanguineo(ts)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        tipoSanguineo === ts && styles.chipTextActive,
                      ]}
                    >
                      {ts}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Alergias</Text>
              <TextInput
                style={styles.input}
                placeholder="Opcional"
                value={alergias}
                onChangeText={setAlergias}
              />

              <Text style={styles.label}>Histórico Clínico</Text>
              <TextInput
                style={styles.input}
                placeholder="Opcional"
                value={historicoClinico}
                onChangeText={setHistoricoClinico}
              />
            </View>
          )}
        </View>

        {/* 2. Triagem & Glasgow */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Triagem</Text>

          <View style={styles.twoCol}>
            <View style={{ flex: 2 }}>
              <Text style={styles.label}>Protocolo</Text>
              <View style={styles.segmentRow}>
                <TouchableOpacity
                  style={[
                    styles.segmentBtn,
                    sistemaTriagem === 'MANCHESTER' && styles.segmentActive,
                  ]}
                  onPress={() => switchSistema('MANCHESTER')}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      sistemaTriagem === 'MANCHESTER' &&
                        styles.segmentTextActive,
                    ]}
                  >
                    Manchester
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.segmentBtn,
                    sistemaTriagem === 'START' && styles.segmentActive,
                  ]}
                  onPress={() => switchSistema('START')}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      sistemaTriagem === 'START' && styles.segmentTextActive,
                    ]}
                  >
                    START
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Glasgow (3-15)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={2}
                value={glasgow}
                onChangeText={(txt) => setGlasgow(onlyDigits(txt, 2))}
              />
            </View>
          </View>

          <View style={[styles.chipsWrap, { marginTop: 10 }]}>
            {opcoesTriagem.map((opt) => {
              const active = protocolo === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.triageChip,
                    active && {
                      backgroundColor: opt.color,
                      borderColor: opt.color,
                    },
                  ]}
                  onPress={() => setProtocolo(opt.value)}
                >
                  <Text
                    style={[
                      styles.triageChipText,
                      active && { color: '#FFFFFF' },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 3. Sinais Vitais */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Sinais Vitais</Text>
          <View style={styles.threeCol}>
            <View style={styles.col}>
              <Text style={styles.label}>PA</Text>
              <TextInput
                style={styles.input}
                placeholder="120/80"
                keyboardType="numbers-and-punctuation"
                maxLength={7}
                value={pa}
                onChangeText={(txt) => setPa(onlyBloodPressure(txt))}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>FC (bpm)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={3}
                value={fc}
                onChangeText={(txt) => setFc(onlyDigits(txt, 3))}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>SpO₂ (%)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={3}
                value={spo2}
                onChangeText={(txt) => setSpo2(onlyDigits(txt, 3))}
              />
            </View>
          </View>
          <View style={styles.threeCol}>
            <View style={styles.col}>
              <Text style={styles.label}>Temp (°C)</Text>
              <TextInput
                style={styles.input}
                keyboardType="decimal-pad"
                maxLength={5}
                value={temp}
                onChangeText={(txt) => setTemp(onlyDecimal(txt, 5))}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>FR</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={3}
                value={fr}
                onChangeText={(txt) => setFr(onlyDigits(txt, 3))}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Glicemia</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="mg/dL"
                value={glicemia}
                onChangeText={(txt) => setGlicemia(onlyDigits(txt, 4))}
              />
            </View>
          </View>
        </View>

        {/* 4. Medicamentos */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Medicamentos</Text>
          {medicamentos.length === 0 ? (
            <Text style={styles.emptyText}>Nenhum medicamento local.</Text>
          ) : (
            <View style={{ gap: 6 }}>
              {medicamentos.map((m) => {
                const checked = Boolean(selectedMeds[m.id]);
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.selectRow, checked && styles.selectRowActive]}
                    onPress={() => toggleMed(m.id)}
                  >
                    <Text
                      style={[
                        styles.selectTitle,
                        checked && styles.selectTitleActive,
                      ]}
                    >
                      {checked ? '☑ ' : '☐ '}
                      {m.nome}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* 5. Observações + Salvar */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Observações</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            multiline
            placeholder="Opcional"
            value={observacoes}
            onChangeText={setObservacoes}
          />

          <TouchableOpacity
            style={[
              styles.submitBtn,
              networkStatus.isOnline ? styles.submitOnline : styles.submitOffline,
              saving && styles.disabledBtn,
            ]}
            onPress={handleSubmit}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitText}>
                {networkStatus.isOnline
                  ? 'Salvar Atendimento'
                  : 'Salvar Offline'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  content: {
    padding: 14,
    paddingBottom: 30,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F2C59',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 12,
    color: '#64748B',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: '#0F2C59',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginTop: 8,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  textArea: {
    minHeight: 68,
    textAlignVertical: 'top',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
  },
  threeCol: {
    flexDirection: 'row',
    gap: 8,
  },
  col: {
    flex: 1,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  chipActive: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  triageChip: {
    flex: 1,
    minWidth: '22%',
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  triageChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  selectRow: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    marginBottom: 6,
  },
  selectRowActive: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  selectTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  selectTitleActive: {
    color: '#1D4ED8',
  },
  selectSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  submitBtn: {
    marginTop: 14,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  submitOnline: {
    backgroundColor: '#059669',
  },
  submitOffline: {
    backgroundColor: '#B45309',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  submitText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
});
