/**
 * Utilitários de máscara automática e validação estrita de campos clínicos/cadastrais.
 */

export function onlyDigits(value: string, maxLen?: number): string {
  const digits = value.replace(/\D/g, '');
  return typeof maxLen === 'number' ? digits.slice(0, maxLen) : digits;
}

export function onlyDecimal(value: string, maxLen = 5): string {
  const cleaned = value.replace(',', '.').replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized =
    parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  return normalized.slice(0, maxLen);
}

export function onlyBloodPressure(value: string): string {
  const cleaned = value.replace(/[^0-9/]/g, '');
  const parts = cleaned.split('/');
  const normalized =
    parts.length > 2 ? `${parts[0]}/${parts.slice(1).join('')}` : cleaned;
  return normalized.slice(0, 7);
}

/** Formata CPF automaticamente enquanto digita: 000.000.000-00 */
export function formatCpf(value: string): string {
  const d = onlyDigits(value, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

export function isValidCpfFormat(value: string): boolean {
  return onlyDigits(value).length === 11;
}

/** Formata data de nascimento automaticamente enquanto digita: DD-MM-AAAA */
export function formatDateBR(value: string): string {
  const d = onlyDigits(value, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}-${d.slice(2)}`;
  return `${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4, 8)}`;
}

/**
 * Valida DD-MM-AAAA (calendário real) e converte para ISO AAAA-MM-DD (exigido por java.time.LocalDate).
 * Retorna null se vazio; lança objeto com erro se inválido.
 */
export function parseDateBRToIso(value: string): {
  iso: string | null;
  error?: string;
} {
  const trimmed = value.trim();
  if (!trimmed) {
    return { iso: null };
  }

  const match = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) {
    return { iso: null, error: 'Data de nascimento deve estar no formato DD-MM-AAAA.' };
  }

  const day = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const year = Number.parseInt(match[3], 10);
  const currentYear = new Date().getFullYear();

  if (year < 1900 || year > currentYear) {
    return {
      iso: null,
      error: `Ano de nascimento deve estar entre 1900 e ${currentYear}.`,
    };
  }
  if (month < 1 || month > 12) {
    return { iso: null, error: 'Mês de nascimento inválido (01 a 12).' };
  }

  const dateCheck = new Date(year, month - 1, day);
  if (
    dateCheck.getFullYear() !== year ||
    dateCheck.getMonth() !== month - 1 ||
    dateCheck.getDate() !== day
  ) {
    return { iso: null, error: 'Data de nascimento inexistente no calendário.' };
  }

  return {
    iso: `${match[3]}-${match[2]}-${match[1]}`,
  };
}

/** Normaliza data salva na outbox para ISO AAAA-MM-DD ou null (evita quebra de desserialização no Java). */
export function sanitizeIsoDateOrNull(value?: string | null): string | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map((n) => Number.parseInt(n, 10));
    const dt = new Date(y, m - 1, d);
    if (
      y >= 1900 &&
      y <= new Date().getFullYear() &&
      dt.getFullYear() === y &&
      dt.getMonth() === m - 1 &&
      dt.getDate() === d
    ) {
      return trimmed;
    }
    return null;
  }

  const br = parseDateBRToIso(trimmed);
  return br.iso;
}

/** Formata telefone brasileiro: (00) 00000-0000 ou (00) 0000-0000 */
export function formatPhoneBR(value: string): string {
  const d = onlyDigits(value, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`;
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isValidName(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 2 && /[a-zA-ZÀ-ÿ]/.test(trimmed);
}
