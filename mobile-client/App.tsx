import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  SafeAreaView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { networkMonitor } from './src/patterns/NetworkMonitor';
import { syncOutboxManager } from './src/patterns/SyncOutboxManager';
import {
  clinicalRepository,
  type LocalStats,
} from './src/repositories/clinicalRepository';
import { ConsultasScreen } from './src/screens/ConsultasScreen';
import { HomeSyncScreen } from './src/screens/HomeSyncScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { OcorrenciaScreen } from './src/screens/OcorrenciaScreen';
import { apiClient } from './src/services/apiClient';
import type {
  Atendimento,
  Medicamento,
  NetworkStatus,
  Prontuario,
  SessionData,
  SyncOutboxItem,
} from './src/types/models';

type AppTab = 'home' | 'ocorrencia' | 'base';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<SessionData | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(
    networkMonitor.getStatus()
  );
  const [lastBanner, setLastBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [stats, setStats] = useState<LocalStats>({
    medicamentos: 0,
    pessoas: 0,
    prontuarios: 0,
    atendimentos: 0,
    pendingOutbox: 0,
    pendingLogs: 0,
  });
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([]);
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [outboxItems, setOutboxItems] = useState<SyncOutboxItem[]>([]);

  const refreshLocalData = useCallback(async () => {
    const [nextStats, meds, pronts, atends, outbox] = await Promise.all([
      clinicalRepository.getLocalStats(),
      clinicalRepository.listMedicamentos(),
      clinicalRepository.listProntuarios(),
      clinicalRepository.listAtendimentos(),
      clinicalRepository.listOutbox(),
    ]);
    setStats(nextStats);
    setMedicamentos(meds);
    setProntuarios(pronts);
    setAtendimentos(atends);
    setOutboxItems(outbox);
  }, []);

  // Inicializa SQLite, Sessão persistida e Padrão Observer (NetworkMonitor -> SyncOutboxManager)
  useEffect(() => {
    networkMonitor.start();
    syncOutboxManager.attach();

    const unsubNet = networkMonitor.subscribe((status) => {
      setNetworkStatus(status);
    });

    const unsubSync = syncOutboxManager.subscribe((event) => {
      if (event.type === 'SYNC_STARTED') {
        setLastBanner({
          type: 'info',
          text:
            event.trigger === 'AUTO_OBSERVER'
              ? 'Conexão restabelecida! Observer drenando fila Outbox automaticamente...'
              : 'Sincronizando pendências com o Portal...',
        });
      } else if (event.type === 'SYNC_COMPLETED' && event.result) {
        setLastBanner({ type: 'success', text: event.result.message });
        void refreshLocalData();
      } else if (event.type === 'SYNC_ERROR' && event.error) {
        setLastBanner({ type: 'error', text: event.error });
        void refreshLocalData();
      }
    });

    (async () => {
      try {
        const saved = await clinicalRepository.getSession();
        if (saved) {
          apiClient.configure(saved.apiBaseUrl, saved.token);
          setSession(saved);
          syncOutboxManager.setEnabled(true);
          await refreshLocalData();
        }
      } finally {
        setBooting(false);
      }
    })();

    return () => {
      unsubNet();
      unsubSync();
      syncOutboxManager.detach();
      networkMonitor.stop();
    };
  }, [refreshLocalData]);

  async function handleAuthenticated(newSession: SessionData) {
    setSession(newSession);
    syncOutboxManager.setEnabled(true);
    setActiveTab('home');
    await refreshLocalData();
  }

  async function handleLogout() {
    syncOutboxManager.setEnabled(false);
    await clinicalRepository.clearSession();
    apiClient.setToken(null);
    setSession(null);
    setLastBanner(null);
  }

  if (booting) {
    return (
      <View style={styles.bootContainer}>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={styles.bootText}>Inicializando SQLite MedicalField...</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  if (!session) {
    return (
      <>
        <LoginScreen onAuthenticated={handleAuthenticated} />
        <StatusBar style="light" />
      </>
    );
  }

  const androidPaddingTop =
    Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 24 : 0;

  return (
    <SafeAreaView style={[styles.safeArea, { paddingTop: androidPaddingTop }]}>
      <StatusBar style="light" />

      {/* Cabeçalho com Status Real de Rede + Switch "Forçar Offline" */}
      <View
        style={[
          styles.header,
          networkStatus.isOnline ? styles.headerOnline : styles.headerOffline,
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>MedicalField Mobile</Text>
          <Text style={styles.headerStatus}>
            {networkStatus.isOnline
              ? `● ONLINE (${networkStatus.connectionType.toUpperCase()})`
              : networkStatus.isForcedOffline
                ? '● OFFLINE (FORÇADO NA UI)'
                : '● OFFLINE (SEM REDE REAL)'}
          </Text>
        </View>

        <View style={styles.switchBox}>
          <Text style={styles.switchLabel}>Forçar Offline</Text>
          <Switch
            value={networkStatus.isForcedOffline}
            onValueChange={(val) => networkMonitor.setForcedOffline(val)}
            trackColor={{ false: '#64748B', true: '#FCA5A5' }}
            thumbColor={networkStatus.isForcedOffline ? '#DC2626' : '#FFFFFF'}
          />
        </View>
      </View>

      {/* Conteúdo da Aba Ativa */}
      <View style={styles.body}>
        {activeTab === 'home' && (
          <HomeSyncScreen
            session={session}
            networkStatus={networkStatus}
            stats={stats}
            outboxItems={outboxItems}
            lastBanner={lastBanner}
            onRefreshData={refreshLocalData}
            onBanner={setLastBanner}
            onGoToOcorrencia={() => setActiveTab('ocorrencia')}
            onLogout={handleLogout}
          />
        )}

        {activeTab === 'ocorrencia' && (
          <OcorrenciaScreen
            profissional={session.profissional}
            networkStatus={networkStatus}
            prontuarios={prontuarios}
            medicamentos={medicamentos}
            onSaved={async (msg) => {
              setLastBanner({ type: 'success', text: msg });
              await refreshLocalData();
              setActiveTab('home');
            }}
          />
        )}

        {activeTab === 'base' && (
          <ConsultasScreen
            medicamentos={medicamentos}
            prontuarios={prontuarios}
            atendimentos={atendimentos}
          />
        )}
      </View>

      {/* Navegação Inferior */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'home' && styles.tabItemActive]}
          onPress={() => setActiveTab('home')}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'home' && styles.tabLabelActive,
            ]}
          >
            Início / Sync
            {stats.pendingOutbox > 0 ? ` (${stats.pendingOutbox})` : ''}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'ocorrencia' && styles.tabItemActive,
          ]}
          onPress={() => setActiveTab('ocorrencia')}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'ocorrencia' && styles.tabLabelActive,
            ]}
          >
            + Ocorrência
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'base' && styles.tabItemActive]}
          onPress={() => setActiveTab('base')}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'base' && styles.tabLabelActive,
            ]}
          >
            Base Local
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bootContainer: {
    flex: 1,
    backgroundColor: '#081A36',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  bootText: {
    color: '#DBEAFE',
    fontSize: 14,
    fontWeight: '600',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#0F2C59',
  },
  header: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerOnline: {
    backgroundColor: '#0F2C59',
  },
  headerOffline: {
    backgroundColor: '#991B1B',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  headerStatus: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  switchBox: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  switchLabel: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  body: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderColor: '#CBD5E1',
    paddingBottom: Platform.OS === 'ios' ? 10 : 6,
    paddingTop: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    marginHorizontal: 4,
    borderRadius: 8,
  },
  tabItemActive: {
    backgroundColor: '#EFF6FF',
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  tabLabelActive: {
    color: '#1D4ED8',
  },
});
