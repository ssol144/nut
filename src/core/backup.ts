/**
 * 백업 코드 (11-3장): 저장 데이터를 압축·인코딩한 문자열. 클라우드 장애 대비.
 * 형식: "NC1z-<본문>-<검사값>" (z = deflate 압축, r = 압축 안 함). 본문은 base64url.
 * 검사값으로 복사 중 잘리거나 틀린 코드를 걸러낸다.
 */
import { parseSave, serializeSave, type SaveData } from './save';

const PREFIX = 'NC1';

function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function toB64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

const canCompress = (): boolean => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

export async function encodeBackup(s: SaveData): Promise<string> {
  const json = serializeSave(s);
  const raw = new TextEncoder().encode(json);
  if (canCompress()) {
    const z = await pipe(raw, new CompressionStream('deflate-raw'));
    const body = toB64Url(z);
    return `${PREFIX}z-${body}-${fnv(body)}`;
  }
  const body = toB64Url(raw);
  return `${PREFIX}r-${body}-${fnv(body)}`;
}

/** 잘못된 코드면 null. 띄어쓰기·줄바꿈은 무시 */
export async function decodeBackup(code: string): Promise<SaveData | null> {
  const m = /^NC1([zr])-([A-Za-z0-9_-]+)-([0-9a-f]{8})$/.exec(code.replace(/\s+/g, ''));
  if (!m) return null;
  const [, mode, body, sum] = m;
  if (fnv(body) !== sum) return null;
  try {
    let bytes = fromB64Url(body);
    if (mode === 'z') {
      if (!canCompress()) return null;
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    }
    const text = new TextDecoder().decode(bytes);
    JSON.parse(text); // 깨진 데이터 확인
    return parseSave(text);
  } catch {
    return null;
  }
}
