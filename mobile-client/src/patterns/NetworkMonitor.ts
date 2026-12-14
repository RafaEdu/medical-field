import NetInfo, {
  type NetInfoState,
  type NetInfoSubscription,
} from '@react-native-community/netinfo';
import type { NetworkStatus } from '../types/models';

export type NetworkObserver = (
  status: NetworkStatus,
  previousStatus: NetworkStatus
) => void;

/**
 * [PADRÃO DE PROJETO: OBSERVER PATTERN — Subject / Observado]
 * - O que faz: Mantém o estado de conectividade (`isOnline = netInfoConnected && !isForcedOffline`)
 *   combinando o sensor real (`@react-native-community/netinfo`) com o switch "Offline" da UI.
 * - Como funciona: Permite inscrição via `subscribe(observer)` e, em `updateStatus()`,
 *   notifica todos os Observers sempre que há transição de rede.
 * - Onde é acionado no projeto:
 *   • Observers inscritos:
 *     1) `SyncOutboxManager.ts` (`attach` -> dispara sincronização automática ao voltar online).
 *     2) `App.tsx` (`useEffect` -> atualiza cabeçalho Online/Offline; `Switch` -> chama `setForcedOffline`).
 */
export class NetworkMonitor {
  private observers = new Set<NetworkObserver>();
  private netInfoUnsubscribe: NetInfoSubscription | null = null;
  private currentStatus: NetworkStatus = {
    netInfoConnected: true,
    isForcedOffline: false,
    isOnline: true,
    connectionType: 'unknown',
  };

  start(): void {
    if (this.netInfoUnsubscribe) return;

    NetInfo.fetch()
      .then((state) => this.handleNetInfoChange(state))
      .catch(() => {
        // mantém estado atual
      });

    this.netInfoUnsubscribe = NetInfo.addEventListener((state) => {
      this.handleNetInfoChange(state);
    });
  }

  stop(): void {
    if (this.netInfoUnsubscribe) {
      this.netInfoUnsubscribe();
      this.netInfoUnsubscribe = null;
    }
  }

  getStatus(): NetworkStatus {
    return { ...this.currentStatus };
  }

  setForcedOffline(forced: boolean): void {
    if (this.currentStatus.isForcedOffline === forced) return;
    this.updateStatus({
      ...this.currentStatus,
      isForcedOffline: forced,
      isOnline: this.currentStatus.netInfoConnected && !forced,
    });
  }

  subscribe(observer: NetworkObserver): () => void {
    this.observers.add(observer);
    return () => {
      this.observers.delete(observer);
    };
  }

  private handleNetInfoChange(state: NetInfoState): void {
    const connected =
      Boolean(state.isConnected) && state.isInternetReachable !== false;
    const isOnline = connected && !this.currentStatus.isForcedOffline;
    this.updateStatus({
      netInfoConnected: connected,
      isForcedOffline: this.currentStatus.isForcedOffline,
      isOnline,
      connectionType: state.type || 'unknown',
    });
  }

  private updateStatus(next: NetworkStatus): void {
    const prev = this.currentStatus;
    const changed =
      prev.netInfoConnected !== next.netInfoConnected ||
      prev.isForcedOffline !== next.isForcedOffline ||
      prev.isOnline !== next.isOnline ||
      prev.connectionType !== next.connectionType;

    this.currentStatus = next;

    if (changed) {
      this.observers.forEach((observer) => {
        try {
          observer({ ...next }, { ...prev });
        } catch (err) {
          console.warn('[NetworkMonitor] Erro ao notificar observer:', err);
        }
      });
    }
  }
}

export const networkMonitor = new NetworkMonitor();
