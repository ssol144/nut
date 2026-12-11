/**
 * 닉네임과 친구 그룹 (12-1, 12-2, 12-4장).
 *   users/{uid}        { nickname, groupId }
 *   groups/{groupId}   { code, ownerUid, memberUids[], names{uid: 닉네임}, createdAt }
 *   groupCodes/{code}  { groupId }
 * names는 그룹 안 닉네임 중복 확인과 랭킹 표시용으로 그룹 문서에 같이 둔다.
 * 오류는 code 가 붙은 Error로 던진다: no-group / full / name-taken / bad-code / already-in-group / timeout / 그 외 Firebase 코드
 */
import { ONLINE } from '../config/balance';
import { cleanNickname, isValidGroupCode, makeGroupCode, nicknameTaken, normalizeGroupCode } from '../core/profile';
import { getDb, withTimeout } from './firebase';

export interface Profile {
  uid: string;
  nickname: string;
  groupId: string | null;
}

export interface GroupInfo {
  id: string;
  code: string;
  ownerUid: string;
  memberUids: string[];
  names: Record<string, string>;
}

const fail = (code: string) => Object.assign(new Error(code), { code });

let cached: Profile | null = null;
let cachedGroup: GroupInfo | null = null;

export function cachedProfile(): Profile | null {
  return cached;
}

export function cachedGroupInfo(): GroupInfo | null {
  return cachedGroup;
}

export function clearProfileCache(): void {
  cached = null;
  cachedGroup = null;
}

const fs = () => import('firebase/firestore');
const T = ONLINE.requestTimeoutMs;

/** 내 프로필 읽기 (없으면 닉네임 빈 값) */
export async function loadProfile(uid: string): Promise<Profile> {
  const [db, m] = await Promise.all([getDb(), fs()]);
  const snap = await withTimeout(m.getDoc(m.doc(db, 'users', uid)), T);
  const d = snap.exists() ? snap.data() : {};
  cached = {
    uid,
    nickname: typeof d.nickname === 'string' ? d.nickname : '',
    groupId: typeof d.groupId === 'string' && d.groupId ? d.groupId : null,
  };
  if (!cached.groupId) cachedGroup = null;
  return cached;
}

export async function loadGroup(groupId: string): Promise<GroupInfo | null> {
  const [db, m] = await Promise.all([getDb(), fs()]);
  const snap = await withTimeout(m.getDoc(m.doc(db, 'groups', groupId)), T);
  if (!snap.exists()) return null;
  const d = snap.data();
  cachedGroup = {
    id: groupId,
    code: d.code ?? '',
    ownerUid: d.ownerUid ?? '',
    memberUids: Array.isArray(d.memberUids) ? d.memberUids : [],
    names: d.names ?? {},
  };
  return cachedGroup;
}

/** 닉네임 정하기·바꾸기. 그룹에 있으면 그룹 안 중복을 확인하고 그룹 표시 이름도 바꾼다 */
export async function saveNickname(uid: string, raw: string): Promise<void> {
  const nick = cleanNickname(raw);
  const [db, m] = await Promise.all([getDb(), fs()]);
  const userRef = m.doc(db, 'users', uid);
  await withTimeout(
    m.runTransaction(db, async (tx) => {
      const u = await tx.get(userRef);
      const groupId = u.exists() && typeof u.data().groupId === 'string' ? (u.data().groupId as string) : '';
      if (groupId) {
        const gRef = m.doc(db, 'groups', groupId);
        const g = await tx.get(gRef);
        if (g.exists()) {
          if (nicknameTaken(nick, g.data().names ?? {}, uid)) throw fail('name-taken');
          tx.update(gRef, { [`names.${uid}`]: nick });
        }
      }
      tx.set(userRef, { nickname: nick, updatedAt: m.serverTimestamp() }, { merge: true });
    }),
    T,
  );
  cached = { uid, nickname: nick, groupId: cached?.uid === uid ? cached.groupId : null };
}

/** 그룹 만들기: 새 코드를 받아 돌려준다 */
export async function createGroup(uid: string, nickname: string): Promise<GroupInfo> {
  const [db, m] = await Promise.all([getDb(), fs()]);
  const userRef = m.doc(db, 'users', uid);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeGroupCode();
    const codeRef = m.doc(db, 'groupCodes', code);
    const gRef = m.doc(m.collection(db, 'groups'));
    try {
      await withTimeout(
        m.runTransaction(db, async (tx) => {
          const u = await tx.get(userRef);
          if (u.exists() && u.data().groupId) throw fail('already-in-group');
          const c = await tx.get(codeRef);
          if (c.exists()) throw fail('code-used');
          tx.set(gRef, {
            code,
            ownerUid: uid,
            memberUids: [uid],
            names: { [uid]: nickname },
            createdAt: m.serverTimestamp(),
          });
          tx.set(codeRef, { groupId: gRef.id });
          tx.set(userRef, { groupId: gRef.id, updatedAt: m.serverTimestamp() }, { merge: true });
        }),
        T,
      );
    } catch (e) {
      if ((e as { code?: string }).code === 'code-used') continue;
      throw e;
    }
    cached = { uid, nickname, groupId: gRef.id };
    cachedGroup = { id: gRef.id, code, ownerUid: uid, memberUids: [uid], names: { [uid]: nickname } };
    return cachedGroup;
  }
  throw fail('code-used');
}

/** 코드로 그룹 참가 */
export async function joinGroup(uid: string, nickname: string, rawCode: string): Promise<GroupInfo> {
  const code = normalizeGroupCode(rawCode);
  if (!isValidGroupCode(code)) throw fail('bad-code');
  const [db, m] = await Promise.all([getDb(), fs()]);
  const codeSnap = await withTimeout(m.getDoc(m.doc(db, 'groupCodes', code)), T);
  if (!codeSnap.exists()) throw fail('no-group');
  const groupId = String(codeSnap.data().groupId ?? '');
  const gRef = m.doc(db, 'groups', groupId);
  const userRef = m.doc(db, 'users', uid);
  await withTimeout(
    m.runTransaction(db, async (tx) => {
      const u = await tx.get(userRef);
      const g = await tx.get(gRef);
      if (!g.exists()) throw fail('no-group');
      const cur = u.exists() ? u.data().groupId : null;
      if (cur && cur !== groupId) throw fail('already-in-group');
      const members: string[] = g.data().memberUids ?? [];
      if (!members.includes(uid) && members.length >= ONLINE.groupMaxMembers) throw fail('full');
      if (nicknameTaken(nickname, g.data().names ?? {}, uid)) throw fail('name-taken');
      tx.update(gRef, { memberUids: m.arrayUnion(uid), [`names.${uid}`]: nickname });
      tx.set(userRef, { groupId, updatedAt: m.serverTimestamp() }, { merge: true });
    }),
    T,
  );
  cached = { uid, nickname, groupId };
  return (await loadGroup(groupId)) ?? { id: groupId, code, ownerUid: '', memberUids: [uid], names: { [uid]: nickname } };
}

/** 그룹 나가기 (다른 그룹에 들어가려면 먼저 나간다) */
export async function leaveGroup(uid: string): Promise<void> {
  const [db, m] = await Promise.all([getDb(), fs()]);
  const userRef = m.doc(db, 'users', uid);
  await withTimeout(
    m.runTransaction(db, async (tx) => {
      const u = await tx.get(userRef);
      const groupId = u.exists() ? u.data().groupId : null;
      if (groupId) {
        const gRef = m.doc(db, 'groups', groupId);
        const g = await tx.get(gRef);
        if (g.exists()) tx.update(gRef, { memberUids: m.arrayRemove(uid), [`names.${uid}`]: m.deleteField() });
      }
      tx.set(userRef, { groupId: null, updatedAt: m.serverTimestamp() }, { merge: true });
    }),
    T,
  );
  if (cached?.uid === uid) cached = { ...cached, groupId: null };
  cachedGroup = null;
}
