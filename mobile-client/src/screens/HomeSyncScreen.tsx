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
  onGoToOcorrencia: () => void;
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
  onGoToOcorrencia,
  onLogout,
}: HomeSyncScreenProps) {
  const [pulling, setPulling] = useState(false);
  const [pushing, setPushing] = useState(false);

  async function handlePull() {
    if (!networkStatus.isOnline) {
      onBanner({
        type: 'error',
        text: 'Você está OFFLINE. Conecte-se ou desative "Forçar Offline" para baixar dados do Portal.',
      });
      return;
    }

    setPulling(true);
    try {
      const res = await clinicalRepository.pullFromServer();
      await onRefreshData();
      onBanner({
        type: 'success',
        text: `Pull concluído! ${res.medicamentos} medicamento(s), ${res.pessoas} paciente(s), ${res.prontuarios} prontuário(s) e ${res.atendimentos} atendimento(s) salvos no SQLite local.`,
      });
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as Error)?.message ||
        'Erro ao sincronizar dados do Portal.';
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
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      {/* Card Profissional */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.profName}>{session.profissional.nome}</Text>
            <Text style={styles.profMeta}>
              {session.profissional.registro} • {session.profissional.cargo}
            </Text>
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

      {/* Ações Principais de Sincronização */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Sincronização Offline-First</Text>
        <Text style={styles.sectionSub}>
          O Observer automático drena a fila assim que o celular volta a ficar
          online, ou você pode acionar manualmente abaixo.
        </Text>

        <TouchableOpacity
          style={[
            styles.actionBtn,
            styles.pullBtn,
            (!networkStatus.isOnline || pulling) && styles.disabledBtn,
          ]}
          onPress={handlePull}
          disabled={pulling}
        >
          {pulling ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.actionBtnText}>
              ⬇ Sincronizar do Portal (Receber Dados)
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.actionBtn,
            totalPending > 0 ? styles.pushBtnPending : styles.pushBtnIdle,
            (!networkStatus.isOnline || pushing) && styles.disabledBtn,
          ]}
          onPress={handlePush}
          disabled={pushing}
        >
          {pushing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.actionBtnText}>
              ⬆ Enviar Pendências para o Portal ({stats.pendingOutbox} clínicos
              / {stats.pendingLogs} logs)
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.ocorrenciaBtn]}
          onPress={onGoToOcorrencia}
        >
          <Text style={styles.actionBtnText}>
            + Registrar Nova Ocorrência ({networkStatus.isOnline ? 'ONLINE' : 'OFFLINE'})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Resumo da Base SQLite Local */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Base Local (SQLite no Dispositivo)</Text>
        <View style={styles.kpiGrid}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiVal}>{stats.medicamentos}</Text>
            <Text style={styles.kpiLabel}>Medicamentos</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiVal}>{stats.pessoas}</Text>
            <Text style={styles.kpiLabel}>Pacientes</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiVal}>{stats.prontuarios}</Text>
            <Text style={styles.kpiLabel}>Prontuários</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiVal}>{stats.atendimentos}</Text>
            <Text style={styles.kpiLabel}>Atendimentos</Text>
          </View>
        </View>
      </View>

      {/* Fila Sync Outbox */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>
            Fila Sync Outbox ({outboxItems.length})
          </Text>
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
              {outboxItems.length > 0 ? 'PENDENTE ENVIO' : 'SINCRONIZADO'}
            </Text>
          </View>
        </View>

        {outboxItems.length === 0 ? (
          <Text style={styles.emptyText}>
            Nenhum registro aguardando envio. Novos atendimentos registrados
            offline aparecerão aqui em ordem (PESSOA → PRONTUÁRIO → ATENDIMENTO).
          </Text>
        ) : (
          outboxItems.map((item) => (
            <View key={item.id} style={styles.outboxRow}>
              <View style={styles.rowBetween}>
                <Text style={styles.outboxType}>{item.entity_type}</Text>
                <Text style={styles.outboxId}>
                  UUID: {item.entity_id.slice(0, 8)}...
                </Text>
              </View>
              {item.last_error ? (
                <Text style={styles.outboxErr}>
                  Último erro: {item.last_error}
                </Text>
              ) : null}
            </View>
          ))
        )}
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
    paddingBottom: 30,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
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
    fontSize: 16,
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
    padding: 12,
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
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F2C59',
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  actionBtn: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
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
  ocorrenciaBtn: {
    backgroundColor: '#059669',
    marginBottom: 0,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 8,
  },
  kpiBox: {
    width: '47%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F2C59',
  },
  kpiLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeWarn: { backgroundColor: '#FEF3C7' },
  badgeOk: { backgroundColor: '#DCFCE7' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextWarn: { color: '#92400E' },
  badgeTextOk: { color: '#166534' },
  emptyText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
  },
  outboxRow: {
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  outboxType: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  outboxId: {
    fontSize: 11,
    color: '#78350F',
  },
  outboxErr: {
    fontSize: 11,
    color: '#DC2626',
    marginTop: 4,
  },
});
