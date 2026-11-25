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

const PROTOCOLOS = [
  'MANCHESTER - VERMELHO (Emergência)',
  'MANCHESTER - LARANJA (Muito Urgente)',
  'MANCHESTER - AMARELO (Urgente)',
  'MANCHESTER - VERDE (Pouco Urgente)',
  'START - VERMELHO (Imediato)',
  'START - AMARELO (Atrasado)',
  'START - VERDE (Leve)',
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

  // Nova Pessoa
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [dataNascimento, setDataNascimento] = useState('1990-05-20');
  const [emailContato, setEmailContato] = useState('');
  const [telefoneContato, setTelefoneContato] = useState('');

  // Novo Prontuário
  const [tipoSanguineo, setTipoSanguineo] = useState('O+');
  const [alergias, setAlergias] = useState('');
  const [historicoClinico, setHistoricoClinico] = useState('');

  // Atendimento
  const [glasgow, setGlasgow] = useState('14');
  const [protocolo, setProtocolo] = useState(PROTOCOLOS[2]);
  const [pa, setPa] = useState('130/85 mmHg');
  const [fc, setFc] = useState('92');
  const [spo2, setSpo2] = useState('97');
  const [temp, setTemp] = useState('36.7');
  const [fr, setFr] = useState('18');
  const [glicemia, setGlicemia] = useState('105');
  const [observacoes, setObservacoes] = useState('');

  // Medicamentos selecionados da base local SQLite
  const [selectedMeds, setSelectedMeds] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  function toggleMed(id: string) {
    setSelectedMeds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleSubmit() {
    const parsedGlasgow = Number.parseInt(glasgow, 10);
    if (Number.isNaN(parsedGlasgow) || parsedGlasgow < 3 || parsedGlasgow > 15) {
      Alert.alert('Validação', 'A Escala de Glasgow deve estar entre 3 e 15.');
      return;
    }

    if (modoPaciente === 'EXISTENTE' && !selectedProntuarioId) {
      Alert.alert(
        'Validação',
        'Selecione um prontuário existente ou mude para "Novo Paciente + Prontuário".'
      );
      return;
    }

    if (modoPaciente === 'NOVO' && (!nome.trim() || !cpf.trim())) {
      Alert.alert('Validação', 'Preencha Nome e CPF do novo paciente.');
      return;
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
                nome,
                cpf,
                data_nascimento: dataNascimento,
                email_contato: emailContato,
                telefone_contato: telefoneContato,
              }
            : undefined,
        novoProntuario:
          modoPaciente === 'NOVO'
            ? {
                tipo_sanguineo: tipoSanguineo,
                alergias,
                historico_clinico: historicoClinico,
              }
            : undefined,
        atendimento: {
          escala_glasgow: parsedGlasgow,
          protocolo_triagem: protocolo,
          sinais_vitais: {
            pressao_arterial: pa.trim() || '120/80 mmHg',
            frequencia_cardiaca: Number(fc) || 80,
            saturacao_o2: Number(spo2) || 98,
            temperatura: Number(temp.replace(',', '.')) || 36.5,
            frequencia_respiratoria: Number(fr) || 18,
            glicemia: Number(glicemia) || 100,
          },
          medicamentos_aplicados: medsAplicados,
          observacoes,
        },
      });

      // Limpa campos do formulário após salvar
      setNome('');
      setCpf('');
      setEmailContato('');
      setTelefoneContato('');
      setAlergias('');
      setHistoricoClinico('');
      setObservacoes('');
      setSelectedMeds({});

      Alert.alert(
        outcome.mode === 'ONLINE'
          ? 'Registrado Online!'
          : 'Salvo na Fila Offline!',
        outcome.message
      );
      await onSaved(outcome.message);
    } catch (err) {
      Alert.alert(
        'Erro ao registrar',
        (err as Error)?.message || 'Falha ao salvar ocorrência.'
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
        {/* Seletor de Modo do Paciente */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Paciente e Prontuário</Text>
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
                Paciente Existente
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
                + Novo Paciente + Prontuário
              </Text>
            </TouchableOpacity>
          </View>

          {modoPaciente === 'EXISTENTE' ? (
            <View style={{ marginTop: 10 }}>
              {prontuarios.length === 0 ? (
                <Text style={styles.hintText}>
                  Nenhum prontuário local. Faça "Sincronizar do Portal" na aba
                  Início ou selecione "+ Novo Paciente + Prontuário".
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
                        {pr.pessoa_nome || 'Paciente'} ({pr.tipo_sanguineo || 'N/I'})
                      </Text>
                      <Text style={styles.selectSub}>
                        CPF: {pr.pessoa_cpf || '—'} • Alergias:{' '}
                        {pr.alergias || 'Nenhuma'}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          ) : (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.hintText}>
                Serão gerados UUIDs v4 no dispositivo para Pessoa, Prontuário e
                Atendimento (integridade garantida mesmo 100% offline).
              </Text>

              <Text style={styles.label}>Nome Completo *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Maria Clara Souza"
                value={nome}
                onChangeText={setNome}
              />

              <Text style={styles.label}>CPF *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 987.654.321-11"
                value={cpf}
                onChangeText={setCpf}
              />

              <Text style={styles.label}>Data de Nascimento (AAAA-MM-DD)</Text>
              <TextInput
                style={styles.input}
                placeholder="1990-05-20"
                value={dataNascimento}
                onChangeText={setDataNascimento}
              />

              <Text style={styles.label}>E-mail de Contato (para envio de PDF)</Text>
              <TextInput
                style={styles.input}
                placeholder="paciente@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={emailContato}
                onChangeText={setEmailContato}
              />

              <Text style={styles.label}>Telefone</Text>
              <TextInput
                style={styles.input}
                placeholder="(51) 99999-0000"
                value={telefoneContato}
                onChangeText={setTelefoneContato}
              />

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

              <Text style={styles.label}>Alergias Conhecidas</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Dipirona, Látex (ou Nenhuma)"
                value={alergias}
                onChangeText={setAlergias}
              />

              <Text style={styles.label}>Histórico Clínico</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Comorbidades, cirurgias, medicações de uso contínuo..."
                multiline
                value={historicoClinico}
                onChangeText={setHistoricoClinico}
              />
            </View>
          )}
        </View>

        {/* Triagem e Glasgow */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>2. Triagem e Escala de Glasgow</Text>

          <Text style={styles.label}>Escala de Coma de Glasgow (3 a 15) *</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={glasgow}
            onChangeText={setGlasgow}
            placeholder="3 a 15"
          />

          <Text style={styles.label}>Protocolo de Triagem (Manchester / START)</Text>
          <View style={{ gap: 6 }}>
            {PROTOCOLOS.map((p) => {
              const active = protocolo === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.selectRow, active && styles.selectRowActive]}
                  onPress={() => setProtocolo(p)}
                >
                  <Text
                    style={[
                      styles.selectTitle,
                      active && styles.selectTitleActive,
                    ]}
                  >
                    {p}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Sinais Vitais */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>3. Sinais Vitais</Text>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Text style={styles.label}>Pressão Arterial</Text>
              <TextInput style={styles.input} value={pa} onChangeText={setPa} />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Freq. Cardíaca (bpm)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={fc}
                onChangeText={setFc}
              />
            </View>
          </View>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Text style={styles.label}>Saturação O₂ (%)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={spo2}
                onChangeText={setSpo2}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Temperatura (°C)</Text>
              <TextInput
                style={styles.input}
                keyboardType="decimal-pad"
                value={temp}
                onChangeText={setTemp}
              />
            </View>
          </View>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Text style={styles.label}>Freq. Resp. (irpm)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={fr}
                onChangeText={setFr}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Glicemia (mg/dL)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={glicemia}
                onChangeText={setGlicemia}
              />
            </View>
          </View>
        </View>

        {/* Medicamentos Administrados */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            4. Medicamentos Administrados (Base Local SQLite)
          </Text>
          {medicamentos.length === 0 ? (
            <Text style={styles.hintText}>
              Nenhum medicamento na base local. Clique em "Sincronizar do Portal"
              na aba Início para baixar os medicamentos.
            </Text>
          ) : (
            <View style={{ gap: 8, marginTop: 6 }}>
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
                    <Text style={styles.selectSub}>
                      {m.principio_ativo} • {m.dosagem_padrao}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Observações e Botão Salvar */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>5. Observações Clínicas</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            multiline
            placeholder="Descreva a ocorrência, local, conduta e evolução do paciente..."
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
                  ? 'Salvar e Enviar Agora (ONLINE)'
                  : 'Salvar no SQLite + Fila Outbox (OFFLINE)'}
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
    paddingBottom: 34,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F2C59',
    marginBottom: 8,
  },
  hintText: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 8,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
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
    marginTop: 10,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  textArea: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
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
    paddingHorizontal: 12,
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
    paddingVertical: 15,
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
    fontSize: 14,
  },
});
