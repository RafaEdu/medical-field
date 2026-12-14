import { clinicalRepository } from '../repositories/clinicalRepository';
import { apiClient } from '../services/apiClient';
import type {
  Atendimento,
  NetworkStatus,
  Pessoa,
  Prontuario,
  SyncPushResult,
} from '../types/models';
import { sanitizeIsoDateOrNull } from '../utils/formatters';
import { networkMonitor } from './NetworkMonitor';

export interface SyncEvent {
  type: 'SYNC_STARTED' | 'SYNC_COMPLETED' | 'SYNC_ERROR';
  trigger: 'AUTO_OBSERVER' | 'MANUAL';
  result?: SyncPushResult;
  error?: string;
}

export type SyncListener = (event: SyncEvent) => void;

/**
 * [PADRÃO DE PROJETO: OBSERVER PATTERN — Observer de Rede & Subject de Eventos de Sync]
 * - O que faz: Escuta mudanças do `NetworkMonitor` e drena automaticamente as filas locais
 *   `sync_outbox` e `logs_offline` na transição `Offline -> Online`.
 * - Como funciona:
 *   • Como Observer: em `attach()`, assina `networkMonitor.subscribe(...)` e chama `drainOutboxAndLogs('AUTO_OBSERVER')`.
 *   • Como Subject para a UI: notifica `App.tsx` via `subscribe`/`emit` (`SYNC_STARTED`, `SYNC_COMPLETED`, `SYNC_ERROR`).
 * - Onde aciona o outro lado do projeto:
 *   • API 1 (Java Core): `apiClient.syncPushBatch` -> `POST /api/core/sync` (`SyncController.push` + `LastWriteWinsStrategy`).
 *   • API 3 (Node Logs): `apiClient.pushOfflineLogs` -> `POST /api/logs/log` (`logRoutes.ts` -> `insertOfflineBatch` com `origem = 'OFFLINE'`).
 *   • Também pode ser acionado manualmente em `HomeSyncScreen.tsx` (`handlePush`).
 */
export class SyncOutboxManager {
  private unsubscribeNetwork: (() => void) | null = null;
  private listeners = new Set<SyncListener>();
  private syncing = false;
  private enabled = false;

  attach(): void {
    if (this.unsubscribeNetwork) return;
    this.unsubscribeNetwork = networkMonitor.subscribe(
      (status: NetworkStatus, prev: NetworkStatus) => {
        // Transição Offline -> Online dispara drenagem automática da Outbox
        if (this.enabled && !prev.isOnline && status.isOnline) {
          this.drainOutboxAndLogs('AUTO_OBSERVER').catch(() => {
            // Erro já notificado à UI via evento SYNC_ERROR
          });
        }
      }
    );
  }

  detach(): void {
    if (this.unsubscribeNetwork) {
      this.unsubscribeNetwork();
      this.unsubscribeNetwork = null;
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isSyncing(): boolean {
    return this.syncing;
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: SyncEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // ignora erro de listener de UI
      }
    });
  }

  async drainOutboxAndLogs(
    trigger: 'AUTO_OBSERVER' | 'MANUAL' = 'MANUAL'
  ): Promise<SyncPushResult> {
    if (this.syncing) {
      return {
        pushedEntities: 0,
        pushedLogs: 0,
        message: 'Sincronização já está em andamento.',
      };
    }

    const net = networkMonitor.getStatus();
    if (!net.isOnline) {
      const msg = 'Sem conexão para enviar pendências.';
      if (trigger === 'MANUAL') {
        this.emit({ type: 'SYNC_ERROR', trigger, error: msg });
      }
      throw new Error(msg);
    }

    const outboxItems = await clinicalRepository.listOutbox();
    const pendingLogs = await clinicalRepository.listPendingOfflineLogs();

    if (outboxItems.length === 0 && pendingLogs.length === 0) {
      const emptyResult: SyncPushResult = {
        pushedEntities: 0,
        pushedLogs: 0,
        message: 'Nenhuma pendência para enviar.',
      };
      if (trigger === 'MANUAL') {
        this.emit({ type: 'SYNC_COMPLETED', trigger, result: emptyResult });
      }
      return emptyResult;
    }

    this.syncing = true;
    this.emit({ type: 'SYNC_STARTED', trigger });

    try {
      let pushedEntities = 0;
      let strategyName: string | undefined;

      // 1) Envia entidades clínicas na ordem referencial (Pessoas -> Prontuários -> Atendimentos)
      if (outboxItems.length > 0) {
        const pessoas: Pessoa[] = [];
        const prontuarios: Prontuario[] = [];
        const atendimentos: Atendimento[] = [];

        for (const item of outboxItems) {
          const parsed = JSON.parse(item.payload);
          if (item.entity_type === 'PESSOA') {
            const p = parsed as Pessoa;
            pessoas.push({
              ...p,
              data_nascimento: sanitizeIsoDateOrNull(p.data_nascimento),
            });
          } else if (item.entity_type === 'PRONTUARIO') {
            prontuarios.push(parsed as Prontuario);
          } else if (item.entity_type === 'ATENDIMENTO') {
            atendimentos.push(parsed as Atendimento);
          }
        }

        const pushRes = await apiClient.syncPushBatch({
          pessoas,
          prontuarios,
          atendimentos,
        });
        strategyName = pushRes.estrategia;

        await clinicalRepository.markOutboxBatchSynced(outboxItems);
        pushedEntities = outboxItems.length;
      }

      // 2) Envia logs offline para a API 3 (Node.js) com origem = 'OFFLINE'
      let pushedLogs = 0;
      if (pendingLogs.length > 0) {
        await apiClient.pushOfflineLogs(pendingLogs);
        await clinicalRepository.markOfflineLogsSynced(
          pendingLogs.map((l) => l.id)
        );
        pushedLogs = pendingLogs.length;
      }

      await clinicalRepository.updateLastPush(new Date().toISOString());

      const result: SyncPushResult = {
        pushedEntities,
        pushedLogs,
        strategy: strategyName,
        message: `Enviado: ${pushedEntities} registro(s) e ${pushedLogs} log(s).`,
      };
      this.emit({ type: 'SYNC_COMPLETED', trigger, result });
      return result;
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as Error)?.message ||
        'Falha ao sincronizar pendências offline.';

      await clinicalRepository.markOutboxError(outboxItems, msg);
      this.emit({ type: 'SYNC_ERROR', trigger, error: msg });
      throw new Error(msg);
    } finally {
      this.syncing = false;
    }
  }
}

export const syncOutboxManager = new SyncOutboxManager();
