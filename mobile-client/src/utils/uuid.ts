/**
 * Gera UUID v4 compatível com RFC 4122, PostgreSQL UUID, Java UUID e Hermes/React Native
 * sem depender de polyfills nativos adicionais no Expo Go.
 */
export function generateUuidV4(): string {
  const g = globalThis as {
    crypto?: {
      randomUUID?: () => string;
      getRandomValues?: (arr: Uint8Array) => Uint8Array;
    };
  };

  if (typeof g.crypto?.randomUUID === 'function') {
    try {
      return g.crypto.randomUUID();
    } catch {
      // fallback abaixo
    }
  }

  const bytes = new Uint8Array(16);
  if (typeof g.crypto?.getRandomValues === 'function') {
    try {
      g.crypto.getRandomValues(bytes);
    } catch {
      fillFallbackRandomBytes(bytes);
    }
  } else {
    fillFallbackRandomBytes(bytes);
  }

  // RFC 4122 versão 4 e variante 10xx
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex: string[] = [];
  for (let i = 0; i < 16; i++) {
    hex.push(bytes[i].toString(16).padStart(2, '0'));
  }

  return (
    `${hex[0]}${hex[1]}${hex[2]}${hex[3]}-` +
    `${hex[4]}${hex[5]}-` +
    `${hex[6]}${hex[7]}-` +
    `${hex[8]}${hex[9]}-` +
    `${hex[10]}${hex[11]}${hex[12]}${hex[13]}${hex[14]}${hex[15]}`
  );
}

function fillFallbackRandomBytes(bytes: Uint8Array): void {
  const now = Date.now();
  for (let i = 0; i < bytes.length; i++) {
    const r = Math.floor(Math.random() * 256);
    bytes[i] = (r ^ ((now >> ((i % 4) * 8)) & 0xff)) & 0xff;
  }
}
