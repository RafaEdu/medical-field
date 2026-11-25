import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { syncOutboxManager } from '../patterns/SyncOutboxManager';
import {
  clinicalRepository,
  type LocalStats,
} from '../repositories/clinicalRepository';
import type {
  NetworkStatus,
  SessionData,
  SyncOutboxItem,
} from '../types/models';

interface HomeSyncScreenProps {
  session: SessionData;
  networkStatus: NetworkStatus;
  stats: LocalStats;
  outboxItems: SyncOutboxItem[];
  lastBanner: { type: 'success' | 'error' | 'info'; text: string } | null;
  onRefreshData: () => Promise<void>;
  onBanner: (banner: { type: 'success' | 'error' | 'info'; text: string }) => void;
  onLogout: () => void;
}

export function HomeSyncScreen({
  session,
  networkStatus,
  stats,
  outboxItems,
  lastBanner,
  onRefreshData,
  onBanner,
  onLogout,
}: HomeSyncScreenProps) {
  const [pulling, setPulling] = useState(false);
  const [pushing, setPushing] = useState(false);

  async function handlePull() {
    if (!networkStatus.isOnline) {
      onBanner({ type: 'error', text: 'Sem conexão para receber dados.' });
      return;
    }

    setPulling(true);
    try {
      const res = await clinicalRepository.pullFromServer();
      await onRefreshData();
      onBanner({
        type: 'success',
        text: `Atualizado: ${res.medicamentos} meds, ${res.prontuarios} prontuários, ${res.atendimentos} atendimentos.`,
      });
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as Error)?.message ||
        'Erro ao receber dados.';
      onBanner({ type: 'error', text: msg });
    } finally {
      setPulling(false);
    }
  }

  async function handlePush() {
    setPushing(true);
    try {
      const res = await syncOutboxManager.drainOutboxAndLogs('MANUAL');
      await onRefreshData();
      onBanner({ type: 'success', text: res.message });
    } catch (err) {
      onBanner({
        type: 'error',
        text: (err as Error)?.message || 'Erro ao enviar pendências.',
      });
    } finally {
      setPushing(false);
    }
  }

  const totalPending = stats.pendingOutbox + stats.pendingLogs;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Profissional */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.profName}>{session.profissional.nome}</Text>
            <Text style={styles.profMeta}>{session.profissional.registro}</Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
            <Text style={styles.logoutBtnText}>Sair</Text>
          </TouchableOpacity>
        </View>
      </View>

      {lastBanner && (
        <View
          style={[
            styles.banner,
            lastBanner.type === 'success'
              ? styles.bannerSuccess
              : lastBanner.type === 'error'
                ? styles.bannerError
                : styles.bannerInfo,
          ]}
        >
          <Text
            style={[
              styles.bannerText,
              lastBanner.type === 'success'
                ? styles.bannerTextSuccess
                : lastBanner.type === 'error'
                  ? styles.bannerTextError
                  : styles.bannerTextInfo,
            ]}
          >
            {lastBanner.text}
          </Text>
        </View>
      )}

      {/* Sincronização */}
      <View style={styles.syncRow}>
        <TouchableOpacity
          style={[
            styles.syncBtn,
            styles.pullBtn,
            (!networkStatus.isOnline || pulling) && styles.disabledBtn,
          ]}
          onPress={handlePull}
          disabled={pulling}
        >
          {pulling ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.syncBtnText}>⬇ Receber Dados</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.syncBtn,
            totalPending > 0 ? styles.pushBtnPending : styles.pushBtnIdle,
            (!networkStatus.isOnline || pushing) && styles.disabledBtn,
          ]}
          onPress={handlePush}
          disabled={pushing}
        >
          {pushing ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.syncBtnText}>
              ⬆ Enviar{stats.pendingOutbox > 0 ? ` (${stats.pendingOutbox})` : ''}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Contadores Compactos */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiVal}>{stats.atendimentos}</Text>
          <Text style={styles.kpiLabel}>Atend.</Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiVal}>{stats.prontuarios}</Text>
          <Text style={styles.kpiLabel}>Pront.</Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiVal}>{stats.pessoas}</Text>
          <Text style={styles.kpiLabel}>Pacientes</Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiVal}>{stats.medicamentos}</Text>
          <Text style={styles.kpiLabel}>Meds</Text>
        </View>
      </View>

      {/* Fila Pendente (compacta) */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Fila de Envio</Text>
          <View
            style={[
              styles.badge,
              outboxItems.length > 0 ? styles.badgeWarn : styles.badgeOk,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                outboxItems.length > 0
                  ? styles.badgeTextWarn
                  : styles.badgeTextOk,
              ]}
            >
              {outboxItems.length > 0
                ? `${outboxItems.length} pendente(s)`
                : 'Sincronizado'}
            </Text>
          </View>
        </View>

        {outboxItems.map((item) => (
          <View key={item.id} style={styles.outboxRow}>
            <Text style={styles.outboxType}>{item.entity_type}</Text>
            <Text style={styles.outboxId}>{item.entity_id.slice(0, 8)}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  content: {
    padding: 14,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  profName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F2C59',
  },
  profMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  logoutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  logoutBtnText: {
    color: '#B91C1C',
    fontWeight: '700',
    fontSize: 12,
  },
  banner: {
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  bannerSuccess: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  bannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  bannerInfo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  bannerTextSuccess: { color: '#15803D' },
  bannerTextError: { color: '#B91C1C' },
  bannerTextInfo: { color: '#1D4ED8' },
  syncRow: {
    flexDirection: 'row',
    gap: 10,
  },
  syncBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  pullBtn: {
    backgroundColor: '#2563EB',
  },
  pushBtnPending: {
    backgroundColor: '#7C3AED',
  },
  pushBtnIdle: {
    backgroundColor: '#475569',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  syncBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  kpiVal: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F2C59',
  },
  kpiLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F2C59',
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeWarn: { backgroundColor: '#FEF3C7' },
  badgeOk: { backgroundColor: '#DCFCE7' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextWarn: { color: '#92400E' },
  badgeTextOk: { color: '#166534' },
  outboxRow: {
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  outboxType: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  outboxId: {
    fontSize: 11,
    color: '#78350F',
  },
});
