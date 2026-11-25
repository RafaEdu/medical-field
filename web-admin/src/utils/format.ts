import axios from 'axios';

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(d);
}

export function formatDateOnly(iso?: string | null): string {
  if (!iso) return '—';
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(d);
}

export function getTriageBadgeClass(protocolo?: string | null): string {
  const upper = (protocolo ?? '').toUpperCase();
  if (
    upper.includes('VERMELHO') ||
    upper.includes('EMERG') ||
    upper.includes('IMEDIATO')
  ) {
    return 'badge badge-red';
  }
  if (upper.includes('LARANJA')) return 'badge badge-orange';
  if (upper.includes('AMARELO') || upper.includes('URGENTE')) {
    return 'badge badge-yellow';
  }
  if (upper.includes('VERDE') || upper.includes('LEVE')) {
    return 'badge badge-green';
  }
  if (upper.includes('AZUL')) return 'badge badge-blue';
  if (upper.includes('PRETO')) return 'badge badge-dark';
  return 'badge badge-gray';
}

export function getStatusBadgeClass(code: number): string {
  if (code >= 200 && code < 300) return 'badge badge-green';
  if (code >= 400 && code < 500) return 'badge badge-yellow';
  if (code >= 500) return 'badge badge-red';
  return 'badge badge-gray';
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { message?: string; detail?: string; error?: string }
      | undefined;
    if (data?.message) return data.message;
    if (data?.detail) return data.detail;
    if (data?.error) return data.error;
    if (err.message) return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
