import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type {
  Atendimento,
  Medicamento,
  Prontuario,
} from '../types/models';

interface ConsultasScreenProps {
  medicamentos: Medicamento[];
  prontuarios: Prontuario[];
  atendimentos: Atendimento[];
}

export function ConsultasScreen({
  medicamentos,
  prontuarios,
  atendimentos,
}: ConsultasScreenProps) {
  const [subTab, setSubTab] = useState<'atendimentos' | 'prontuarios' | 'medicamentos'>(
    'atendimentos'
  );

  return (
    <View style={styles.screen}>
      <View style={styles.subTabBar}>
        <TouchableOpacity
          style={[
            styles.subTabBtn,
            subTab === 'atendimentos' && styles.subTabActive,
          ]}
          onPress={() => setSubTab('atendimentos')}
        >
          <Text
            style={[
              styles.subTabText,
              subTab === 'atendimentos' && styles.subTabTextActive,
            ]}
          >
            Atend. ({atendimentos.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.subTabBtn,
            subTab === 'prontuarios' && styles.subTabActive,
          ]}
          onPress={() => setSubTab('prontuarios')}
        >
          <Text
            style={[
              styles.subTabText,
              subTab === 'prontuarios' && styles.subTabTextActive,
            ]}
          >
            Pront. ({prontuarios.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.subTabBtn,
            subTab === 'medicamentos' && styles.subTabActive,
          ]}
          onPress={() => setSubTab('medicamentos')}
        >
          <Text
            style={[
              styles.subTabText,
              subTab === 'medicamentos' && styles.subTabTextActive,
            ]}
          >
            Meds ({medicamentos.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {subTab === 'atendimentos' &&
          (atendimentos.length === 0 ? (
            <Text style={styles.emptyText}>Sem atendimentos.</Text>
          ) : (
            atendimentos.map((at) => (
              <View key={at.id} style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.itemTitle}>
                    {at.pessoa_nome || 'Paciente'}
                  </Text>
                  <View
                    style={[
                      styles.syncBadge,
                      at.synced === 0 ? styles.badgePending : styles.badgeSynced,
                    ]}
                  >
                    <Text
                      style={[
                        styles.syncBadgeText,
                        at.synced === 0
                          ? styles.textPending
                          : styles.textSynced,
                      ]}
                    >
                      {at.synced === 0 ? 'Pendente' : 'Sync'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.itemMeta}>
                  {at.protocolo_triagem} • Glasgow {at.escala_glasgow}/15
                </Text>
                <Text style={styles.itemSub}>
                  {new Date(at.data_atendimento).toLocaleString('pt-BR')}
                </Text>
              </View>
            ))
          ))}

        {subTab === 'prontuarios' &&
          (prontuarios.length === 0 ? (
            <Text style={styles.emptyText}>Sem prontuários.</Text>
          ) : (
            prontuarios.map((pr) => (
              <View key={pr.id} style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.itemTitle}>
                    {pr.pessoa_nome || 'Paciente'}
                  </Text>
                  <View
                    style={[
                      styles.syncBadge,
                      pr.synced === 0 ? styles.badgePending : styles.badgeSynced,
                    ]}
                  >
                    <Text
                      style={[
                        styles.syncBadgeText,
                        pr.synced === 0
                          ? styles.textPending
                          : styles.textSynced,
                      ]}
                    >
                      {pr.synced === 0 ? 'Pendente' : 'Sync'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.itemMeta}>
                  {pr.pessoa_cpf || '—'} • {pr.tipo_sanguineo || '—'}
                </Text>
                {pr.alergias ? (
                  <Text style={styles.itemSub}>Alergias: {pr.alergias}</Text>
                ) : null}
              </View>
            ))
          ))}

        {subTab === 'medicamentos' &&
          (medicamentos.length === 0 ? (
            <Text style={styles.emptyText}>Sem medicamentos.</Text>
          ) : (
            medicamentos.map((med) => (
              <View key={med.id} style={styles.itemCard}>
                <Text style={styles.itemTitle}>{med.nome}</Text>
                <Text style={styles.itemSub}>{med.dosagem_padrao}</Text>
              </View>
            ))
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  subTabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 8,
    gap: 6,
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  subTabActive: {
    backgroundColor: '#0F2C59',
  },
  subTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  subTabTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 14,
    gap: 10,
    paddingBottom: 24,
  },
  emptyText: {
    textAlign: 'center',
    color: '#64748B',
    marginTop: 28,
    fontSize: 13,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F2C59',
    flex: 1,
  },
  itemMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginTop: 3,
  },
  itemSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  syncBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgePending: { backgroundColor: '#FEF3C7' },
  badgeSynced: { backgroundColor: '#DCFCE7' },
  syncBadgeText: { fontSize: 10, fontWeight: '800' },
  textPending: { color: '#92400E' },
  textSynced: { color: '#166534' },
});
