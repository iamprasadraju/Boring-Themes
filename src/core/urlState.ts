import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import type { ThemeDocument } from './schema';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encodeThemeToHash(doc: ThemeDocument): string {
  const json = JSON.stringify(doc);
  const compressed = deflateSync(strToU8(json), { level: 9 });
  return `#t=${bytesToBase64Url(compressed)}`;
}

export function decodeThemeFromHash(hash: string): ThemeDocument | null {
  if (!hash || !hash.includes('t=')) return null;
  const match = hash.match(/[#&]t=([A-Za-z0-9\-_]+)/);
  if (!match) return null;
  try {
    const bytes = base64UrlToBytes(match[1]);
    const inflated = inflateSync(bytes);
    const parsed = JSON.parse(strFromU8(inflated)) as ThemeDocument;
    if (
      parsed &&
      parsed.active &&
      typeof parsed.active.name === 'string' &&
      parsed.active.tokens &&
      typeof parsed.active.tokens === 'object'
    ) {
      return {
        active: {
          ...parsed.active,
          overrides: parsed.active.overrides ?? {},
        },
        paired: parsed.paired ?? null,
      };
    }
    return null;
  } catch {
    return null;
  }
}
