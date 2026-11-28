import { get, onValue, ref, remove, set, update } from 'firebase/database'
import { db } from './firebase'
import { metaRef } from './rooms'
import type { AppUser, TabType } from '../types'

export const SHARE_BASE = import.meta.env.VITE_SHARE_BASE_URL || 'https://synctext.pvlm.site'

export function shareUrl(pin: string): string {
  return `${SHARE_BASE}/?room=${pin}`
}

// Shared links carry a text token instead of the raw 6-digit room code, so
// visitors can open the read-only note without seeing the editable room code.
const TOKEN_ALPHA = 'qwertyuiopasdfghjklzxcvbnm'

export function encodeSharedToken(pin: string): string {
  const body = pin.split('').map((d, i) => TOKEN_ALPHA[(Number(d) + i * 7 + 5) % 26]).join('')
  return `st${body}x`
}

export function decodeSharedToken(token: string): string | null {
  if (!/^st[a-z]+x$/.test(token)) return null
  return token.slice(2, -1).split('').map((c, i) => String((TOKEN_ALPHA.indexOf(c) - (i * 7 + 5) + 26) % 26)).join('')
}

export function sharedNoteUrl(pin: string): string {
  return `${SHARE_BASE}/?shared=${encodeSharedToken(pin)}`
}

export interface SharedNote {
  pin: string
  title: string
  sharedAt: number
  sharedBy: string
  ownerUid?: string
  url: string
  content?: string
  type?: TabType
}

function snapshotRecord(pin: string, title: string, sharedBy: string, content: string, type: TabType, ownerUid?: string): SharedNote {
  return {
    pin,
    title: title || `Room ${pin}`,
    sharedAt: Date.now(),
    sharedBy,
    ownerUid,
    url: sharedNoteUrl(pin),
    content,
    type,
  }
}

// A shared note is a frozen snapshot. Never overwrite an existing one —
// editing the main room must not change what readers of the link see.
export async function ensureSharedSnapshot(
  pin: string,
  title: string,
  sharedBy: string,
  content: string,
  type: TabType = 'text',
  ownerUid?: string,
): Promise<SharedNote> {
  const noteRef = ref(db, `SYNCTEXT/sharedNotes/${pin}`)
  const existing = await get(noteRef)
  if (existing.exists()) {
    const val = existing.val() as SharedNote
    if (ownerUid && !val.ownerUid) {
      await update(noteRef, { ownerUid })
      val.ownerUid = ownerUid
    }
    return val
  }
  const record = snapshotRecord(pin, title, sharedBy, content, type, ownerUid)
  await set(noteRef, record)
  return record
}

export async function shareNote(pin: string, title: string, user: AppUser | null, content = '', type: TabType = 'text') {
  const url = sharedNoteUrl(pin)
  await update(metaRef(pin), { isSaved: true, shared: true })
  await ensureSharedSnapshot(pin, title, user?.displayName || 'Anonymous', content, type, user?.uid)
  return url
}

// Explicit refresh of an existing shared snapshot.
export async function updateSharedSnapshot(
  pin: string,
  title: string,
  sharedBy: string,
  content: string,
  type: TabType = 'text',
  ownerUid?: string,
): Promise<SharedNote> {
  const record: SharedNote = {
    ...snapshotRecord(pin, title, sharedBy, content, type, ownerUid),
    sharedAt: Date.now(),
  }
  await set(ref(db, `SYNCTEXT/sharedNotes/${pin}`), record)
  return record
}

// Make a shared note private — removes its public read-only link.
export async function makePrivate(pin: string) {
  await remove(ref(db, `SYNCTEXT/sharedNotes/${pin}`))
  await update(metaRef(pin), { shared: false })
}

// Fork a shared note into the user's own private room with a NEW code, so
// other people's saved copies stay separate and private.
export async function forkSharedNote(user: AppUser, shared: SharedNote, createRoomFn: (pin: string, user: AppUser | null) => Promise<unknown>, saveProjectFn: (email: string, pin: string, title: string) => Promise<void>): Promise<string> {
  const pin = String(Math.floor(1e5 + Math.random() * 9e5))
  await createRoomFn(pin, user)
  const tab = {
    id: `t-${Date.now()}`,
    title: shared.title,
    type: shared.type || 'text',
    content: shared.content || '',
  }
  await set(ref(db, `SYNCTEXT/projects/${pin}/tabs`), [tab])
  await update(metaRef(pin), { isSaved: true, shared: false })
  await saveProjectFn(user.email || '', pin, shared.title)
  return pin
}

export function watchSharedNotes(cb: (notes: SharedNote[]) => void) {
  return onValue(ref(db, 'SYNCTEXT/sharedNotes'), (snap) => {
    if (!snap.exists()) return cb([])
    const data = snap.val() as Record<string, SharedNote>
    cb(Object.values(data || {}).sort((a, b) => b.sharedAt - a.sharedAt))
  })
}

export function watchSharedNote(pin: string, cb: (note: SharedNote | null) => void) {
  return onValue(ref(db, `SYNCTEXT/sharedNotes/${pin}`), (snap) => {
    cb(snap.exists() ? (snap.val() as SharedNote) : null)
  })
}

export async function unshareNote(pin: string) {
  await remove(ref(db, `SYNCTEXT/sharedNotes/${pin}`))
}
