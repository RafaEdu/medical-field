import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { apiClient, DEFAULT_API_BASE_URL } from '../services/apiClient';
import type { SessionData } from '../types/models';

interface LoginScreenProps {
  onAuthenticated: (session: SessionData) => void;
}

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [apiBaseUrl, setApiBaseUrl] = useState(DEFAULT_API_BASE_URL);
  const [registro, setRegistro] = useState('CRM-RS12345');
  const [senha, setSenha] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    if (!registro.trim() || !senha.trim()) {
      setError('Informe o registro profissional e a senha.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const normalizedUrl = apiBaseUrl.trim().replace(/\/+$/, '');
      apiClient.configure(normalizedUrl, null);
      const res = await apiClient.login(registro.trim(), senha);
      apiClient.configure(normalizedUrl, res.token);

      const session: SessionData = {
        token: res.token,
        profissional: res.profissional,
        apiBaseUrl: normalizedUrl,
      };
      await clinicalRepository.saveSession(session);
      onAuthenticated(session);
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as Error)?.message ||
        'Não foi possível autenticar. Verifique conexão e credenciais.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerBox}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>MF</Text>
          </View>
          <Text style={styles.title}>MedicalField</Text>
          <Text style={styles.subtitle}>
            Prontuário de Emergência • Offline-First
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Acesso do Profissional</Text>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Registro (CRM / COREN / ID)</Text>
          <TextInput
            style={styles.input}
            value={registro}
            onChangeText={setRegistro}
            placeholder="Ex: CRM-RS12345"
            autoCapitalize="characters"
            autoCorrect={false}
          />

          <Text style={styles.label}>Senha</Text>
          <TextInput
            style={styles.input}
            value={senha}
            onChangeText={setSenha}
            placeholder="Digite sua senha"
            secureTextEntry
          />

          <Text style={styles.label}>Servidor API (Gateway Nginx)</Text>
          <TextInput
            style={[styles.input, styles.monoInput]}
            value={apiBaseUrl}
            onChangeText={setApiBaseUrl}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://177.44.248.55/api"
          />

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Entrar e Salvar Sessão</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.quickLabel}>
            Atalhos de demonstração (senha: 123456):
          </Text>
          <View style={styles.quickRow}>
            {['CRM-RS12345', 'COREN-RS9999', 'SOC-001'].map((reg) => (
              <TouchableOpacity
                key={reg}
                style={styles.chipBtn}
                onPress={() => {
                  setRegistro(reg);
                  setSenha('123456');
                }}
              >
                <Text style={styles.chipText}>{reg}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#081A36',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  headerBox: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    color: '#93C5FD',
    fontSize: 13,
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 5,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F2C59',
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
    marginTop: 10,
    textTransform: 'uppercase',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  monoInput: {
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: '#0F2C59',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },
  quickLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 16,
    marginBottom: 8,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  chipText: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '700',
  },
});
