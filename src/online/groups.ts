/**
 * 닉네임과 친구 그룹 (12-1, 12-2, 12-4장).
 *   users/{uid}        { nickname, nickKey, groupId }
 *   nicknames/{키}     { uid, name }   닉네임은 게임 전체에서 한 사람만 (키 = 소문자)
 *   groups/{groupId}   { code, ownerUid, memberUids[], names{uid: 닉네임}, createdAt }
 *   groupCodes/{code}  { groupId }
 * names는 랭킹 등 표시용으로 그룹 문서에 같이 둔다.
 * 오류는 code 가 붙은 Error로 던진다: no-group / full / name-taken(닉네임) / bad-code / already-in-group / timeout / 그 외 Firebase 코드
 */
import { ONLINE } from '../config/balance';
import { cleanNickname, isValidGroupCode, makeGroupCode, nicknameKey, normalizeGroupCode } from '../core/profile';
import { getDb, withTimeout } from './firebase';

export interface Profile {
  uid: string;
  nickname: string;
  /** 전체 닉네임 목록에 등록된 키. 비어 있으면 아직 등록 전 (4-2 초기 버전에서 만든 닉네임) */
  nickKey: string;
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
/** loadProfile 때 같이 읽은 클라우드 저장 원본 (cloudSave.ts가 씀) */
let cloudRaw: unknown = null;

export function lastCloudSaveRaw(): unknown {
  return cloudRaw;
}
let cachedGroup: GroupInfo | null = null;

export function cachedProfile(): Profile | null {
  return cached;
}

export function cachedGroupInfo(): GroupInfo | null {
  return cachedGroup;
}

export function clearProfileCache(): void {
  cached = null;
  cloudRaw = null;
  cachedGroup = null;
}

const fs = () => import('firebase/firestore');
const T = ONLINE.requestTimeoutMs;

/** 내 프로필 읽기 (없으면 닉네임 빈 값) */
export async function loadProfile(uid: string): Promise<Profile> {
  const [db, m] = await Promise.all([getDb(), fs()]);
  const snap = await withTimeout(m.getDoc(m.doc(db, 'users', uid)), T);
  const d = snap.exists() ? snap.data() : {};
  cloudRaw = d.save ?? null;
  cached = {
    uid,
    nickname: typeof d.nickname === 'string' ? d.nickname : '',
    nickKey: typeof d.nickKey === 'string' ? d.nickKey : '',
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

/** 닉네임 정하기·바꾸기. 다른 사람이 쓰는 이름이면 name-taken. 그룹에 있으면 그룹 표시 이름도 바꾼다 */
export async function saveNickname(uid: string, raw: string): Promise<void> {
  const nick = cleanNickname(raw);
  const key = nicknameKey(nick);
  const [db, m] = await Promise.all([getDb(), fs()]);
  const userRef = m.doc(db, 'users', uid);
  const nameRef = m.doc(db, 'nicknames', key);
  let groupId: string | null = null;
  await withTimeout(
    m.runTransaction(db, async (tx) => {
      // 읽기를 먼저 모두 하고 나서 쓰기
      const u = await tx.get(userRef);
      const n = await tx.get(nameRef);
      if (n.exists() && n.data().uid !== uid) throw fail('name-taken');
      const ud = u.exists() ? u.data() : {};
      groupId = typeof ud.groupId === 'string' && ud.groupId ? ud.groupId : null;
      const gRef = groupId ? m.doc(db, 'groups', groupId) : null;
      const g = gRef ? await tx.get(gRef) : null;
      const oldKey = typeof ud.nickKey === 'string' ? ud.nickKey : '';
      if (oldKey && oldKey !== key) tx.delete(m.doc(db, 'nicknames', oldKey));
      tx.set(nameRef, { uid, name: nick });
      tx.set(userRef, { nickname: nick, nickKey: key, updatedAt: m.serverTimestamp() }, { merge: true });
      if (gRef && g?.exists()) tx.update(gRef, { [`names.${uid}`]: nick });
    }),
    T,
  );
  cached = { uid, nickname: nick, nickKey: key, groupId };
  if (cachedGroup && cachedGroup.id === groupId) cachedGroup.names = { ...cachedGroup.names, [uid]: nick };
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
    cached = { uid, nickname, nickKey: cached?.nickKey ?? nicknameKey(nickname), groupId: gRef.id };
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
      tx.update(gRef, { memberUids: m.arrayUnion(uid), [`names.${uid}`]: nickname });
      tx.set(userRef, { groupId, updatedAt: m.serverTimestamp() }, { merge: true });
    }),
    T,
  );
  cached = { uid, nickname, nickKey: cached?.nickKey ?? nicknameKey(nickname), groupId };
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

/**
 * 전체 그룹 (8-3 사용자 결정 "그룹 코드 없이 모든 사람이 한 랭킹"): 로그인한 모든 사람이 그룹 하나(groups/{globalGroupId})에 들어간다.
 * 처음 들어오는 사람이 그룹 문서를 만들고, 다른 그룹에 있었으면 거기서 나온다. 이미 들어가 있으면 아무것도 안 함
 */
export async function ensureGlobalGroup(uid: string, nickname: string): Promise<GroupInfo | null> {
  const gid = ONLINE.globalGroupId;
  if (cached?.uid === uid && cached.groupId === gid && cachedGroup?.id === gid && cachedGroup.memberUids.includes(uid)) {
    return cachedGroup;
  }
  const [db, m] = await Promise.all([getDb(), fs()]);
  const userRef = m.doc(db, 'users', uid);
  const gRef = m.doc(db, 'groups', gid);
  await withTimeout(
    m.runTransaction(db, async (tx) => {
      const u = await tx.get(userRef);
      const g = await tx.get(gRef);
      const cur = u.exists() && typeof u.data().groupId === 'string' ? (u.data().groupId as string) : '';
      const oldRef = cur && cur !== gid ? m.doc(db, 'groups', cur) : null;
      const old = oldRef ? await tx.get(oldRef) : null;
      const members: string[] = g.exists() ? (g.data().memberUids ?? []) : [];
      if (cur === gid && members.includes(uid)) return;
      if (oldRef && old?.exists()) tx.update(oldRef, { memberUids: m.arrayRemove(uid), [`names.${uid}`]: m.deleteField() });
      if (!g.exists()) {
        tx.set(gRef, { code: '', ownerUid: uid, memberUids: [uid], names: { [uid]: nickname }, createdAt: m.serverTimestamp() });
      } else {
        if (!members.includes(uid) && members.length >= ONLINE.groupMaxMembers) throw fail('full');
        tx.update(gRef, { memberUids: m.arrayUnion(uid), [`names.${uid}`]: nickname });
      }
      tx.set(userRef, { groupId: gid, updatedAt: m.serverTimestamp() }, { merge: true });
    }),
    T,
  );
  cached = { uid, nickname, nickKey: cached?.nickKey ?? nicknameKey(nickname), groupId: gid };
  return loadGroup(gid);
}
