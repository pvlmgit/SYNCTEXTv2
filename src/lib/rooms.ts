import { get, onDisconnect, onValue, ref, remove, set, update } from 'firebase/database'
import { db } from './firebase'
import type { AppUser, RoomData, RoomMember, Tab } from '../types'

const ROOT = 'SYNCTEXT'

export function emailKey(email: string | null | undefined) {
  return (email || 'anonymous').replace(/\./g, '_')
}

export function generatePin(): string {
  return String(Math.floor(1e5 + Math.random() * 9e5))
}

export function metaRef(pin: string) {
  return ref(db, `${ROOT}/projects/${pin}/meta`)
}
export function tabsRef(pin: string) {
  return ref(db, `${ROOT}/projects/${pin}/tabs`)
}
export function usersRef(pin: string) {
  return ref(db, `${ROOT}/projects/${pin}/users`)
}
export function projectRef(pin: string) {
  return ref(db, `${ROOT}/projects/${pin}`)
}

export function defaultTabs(): Tab[] {
  return [{ id: String(Date.now()), title: 'Untitled', type: 'text', content: '' }]
}

export function visitorKey(): string {
  let key = localStorage.getItem('visitorKey')
  if (!key) {
    key = `user_${Math.random().toString(36).slice(2, 11)}`
    localStorage.setItem('visitorKey', key)
  }
  return key
}

// Anonymous identity must be per tab: localStorage is shared by every tab of
// the same origin, which makes two tabs collide in presence and typing nodes.
export function tabUid(): string {
  let id = sessionStorage.getItem('synctext-tab-uid')
  if (!id) {
    id = `tab_${Math.random().toString(36).slice(2, 11)}`
    sessionStorage.setItem('synctext-tab-uid', id)
  }
  return id
}

export async function createRoom(pin: string, user: AppUser | null) {
  const createdBy = emailKey(user?.email)
  await set(metaRef(pin), {
    createdAt: Date.now(),
    createdBy,
    isSaved: !!user,
  })
  await set(tabsRef(pin), defaultTabs())
  if (user?.email) {
    await set(ref(db, `${ROOT}/users/${emailKey(user.email)}/savedProjects/${pin}`), {
      id: pin,
      title: 'Untitled Project',
      savedAt: Date.now(),
      originalOwner: user.displayName || 'Anonymous',
      originalOwnerEmail: user.email,
    })
  }
}

export async function roomExists(pin: string): Promise<boolean> {
  return (await get(metaRef(pin))).exists()
}

export function watchRoom(pin: string, cb: (room: RoomData) => void) {
  const room: RoomData = { pin, meta: null, tabs: [], members: [], files: [] }
  const emit = () => cb({ ...room })
  const u1 = onValue(metaRef(pin), (s) => { room.meta = s.exists() ? s.val() : null; emit() })
  const u2 = onValue(tabsRef(pin), (s) => {
    const v = s.val()
    room.tabs = v ? (Array.isArray(v) ? v : Object.values(v)) as Tab[] : []
    emit()
  })
  const u3 = onValue(usersRef(pin), (s) => {
    const v = s.val() || {}
    room.members = Object.values(v) as RoomMember[]
    emit()
  })
  const u4 = onValue(ref(db, `${ROOT}/projects/${pin}/files`), (s) => {
    room.files = s.exists() ? Object.values(s.val()) : []
    emit()
  })
  return () => { u1(); u2(); u3(); u4() }
}

export async function updateTabs(pin: string, tabs: Tab[]) {
  await set(tabsRef(pin), tabs)
}

export async function announcePresence(pin: string, user: AppUser | null) {
  const uid = user?.uid || visitorKey()
  const memberRef = ref(db, `${ROOT}/projects/${pin}/users/${uid}`)
  await set(memberRef, {
    uid,
    name: user?.displayName || 'Anonymous',
    photoURL: user?.photoURL || null,
    email: user?.email || null,
    joinedAt: Date.now(),
  })
  void onDisconnect(memberRef).remove()
  return () => { void set(memberRef, null) }
}

export function watchStats(cb: (stats: { active: number; total: number }) => void) {
  const key = visitorKey()
  const totalRef = ref(db, `${ROOT}/stats/totalUsersByIp`)
  let today = new Date().toISOString().split('T')[0]
  let mine = ref(db, `${ROOT}/stats/activeTodayByIp/${today}/${key}`)
  let activeRef = ref(db, `${ROOT}/stats/activeTodayByIp/${today}`)

  let total = 0
  let active = 0
  const emit = () => cb({ active, total })
  function cbCurrent(totalVal: unknown, activeVal: unknown) {
    if (totalVal !== null) total = Object.keys(totalVal || {}).length
    if (activeVal !== null) {
      const v = activeVal as Record<string, { lastSeenAt: number }>
      const now = Date.now()
      active = Object.values(v || {}).filter((x) => x?.lastSeenAt && now - x.lastSeenAt < 3e5).length
    }
    emit()
  }

  function register() {
    const d = new Date().toISOString().split('T')[0]
    if (d !== today) {
      // day rolled over — move to a new node
      void set(mine, null)
      today = d
      mine = ref(db, `${ROOT}/stats/activeTodayByIp/${today}/${key}`)
      activeRef = ref(db, `${ROOT}/stats/activeTodayByIp/${today}`)
    }
    void set(ref(db, `${ROOT}/stats/totalUsersByIp/${key}`), { lastSeenAt: Date.now() })
    void set(mine, { lastSeenAt: Date.now() })
    void onDisconnect(mine).remove()
  }
  register()

  // Refresh presence so a backgrounded/minimized tab doesn't look inactive.
  const heartbeat = window.setInterval(register, 60000)
  const onVisible = () => { if (document.visibilityState === 'visible') { register(); emit() } }
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('focus', onVisible)

  const u1 = onValue(totalRef, (s) => cbCurrent(s.val(), null))
  const u2 = onValue(activeRef, (s) => cbCurrent(null, s.val()))
  return () => {
    u1(); u2()
    window.clearInterval(heartbeat)
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('focus', onVisible)
    void set(mine, null)
  }
}

export async function setSavedFlag(pin: string, saved: boolean) {
  await set(ref(db, `${ROOT}/projects/${pin}/meta/isSaved`), saved)
}

export async function deleteProjectRef(email: string, pin: string) {
  await remove(ref(db, `${ROOT}/users/${emailKey(email)}/savedProjects/${pin}`))
  await setSavedFlag(pin, false)
}

export async function leaveRoom(pin: string, user: AppUser | null) {
  const meta = (await get(metaRef(pin))).val() as { isSaved?: boolean } | null
  if (meta?.isSaved) return false
  const members = (await get(usersRef(pin))).val() as Record<string, unknown> | null
  if (Object.keys(members || {}).length <= 1) {
    await remove(projectRef(pin))
    return true
  }
  return false
}

export function setTyping(pin: string, uid: string, name: string) {
  return set(ref(db, `${ROOT}/projects/${pin}/typing/${uid}`), { name, at: Date.now() })
}

export function clearTyping(pin: string, uid: string) {
  return set(ref(db, `${ROOT}/projects/${pin}/typing/${uid}`), null)
}

export function watchTyping(pin: string, cb: (entries: { uid: string; name: string }[]) => void) {
  const unsub = onValue(ref(db, `${ROOT}/projects/${pin}/typing`), (snap) => {
    const v = (snap.val() || {}) as Record<string, { name: string; at: number }>
    const now = Date.now()
    cb(Object.entries(v)
      .filter(([, x]) => x?.at && now - x.at < 2500)
      .map(([uid, x]) => ({ uid, name: x.name })))
  })
  return () => {
    unsub()
  }
}

export async function setSecurityPin(pin: string, code?: string) {
  await update(metaRef(pin), code ? { securityPin: code } : { securityPin: null })
}

export async function verifySecurityPin(pin: string, code: string) {
  const meta = (await get(metaRef(pin))).val() as { securityPin?: string } | null
  return !meta?.securityPin || meta.securityPin === code
}
