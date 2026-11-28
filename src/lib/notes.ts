import { onValue, ref, remove, set } from 'firebase/database'
import { db } from './firebase'
import type { AppUser, Note } from '../types'

const root = (uid: string) => `SYNCTEXT/users/${uid}/notes`

export function watchNotes(uid: string, cb: (notes: Note[]) => void) {
  return onValue(ref(db, root(uid)), (snap) => {
    if (!snap.exists()) return cb([])
    const data = snap.val() as Record<string, Note>
    cb(Object.values(data || {}).sort((a, b) => b.updatedAt - a.updatedAt))
  })
}

export function watchNote(uid: string, id: string, cb: (note: Note | null) => void) {
  return onValue(ref(db, `${root(uid)}/${id}`), (snap) => cb(snap.exists() ? (snap.val() as Note) : null))
}

export function newNote(user: AppUser, title = 'Untitled note'): Note {
  const now = Date.now()
  return {
    id: String(now),
    ownerUid: user.uid,
    title,
    content: '',
    type: 'rich',
    privacy: 'normal',
    locked: false,
    pinned: false,
    archived: false,
    trashed: false,
    color: '',
    labels: [],
    shared: false,
    collaborators: {},
    columns: [],
    createdAt: now,
    updatedAt: now,
  }
}

export async function saveNote(note: Note) {
  await set(ref(db, `${root(note.ownerUid)}/${note.id}`), { ...note, updatedAt: Date.now() })
  if (note.shared) {
    await set(ref(db, `SYNCTEXT/publicNotes/${note.id}`), {
      id: note.id,
      title: note.title,
      sharedAt: note.sharedAt || Date.now(),
      owner: note.ownerUid,
    })
  } else {
    await remove(ref(db, `SYNCTEXT/publicNotes/${note.id}`))
  }
}

export async function deleteNote(uid: string, id: string) {
  await remove(ref(db, `${root(uid)}/${id}`))
  await remove(ref(db, `SYNCTEXT/publicNotes/${id}`))
}

export function watchPublicNotes(cb: (notes: { id: string; title: string; sharedAt: number }[]) => void) {
  return onValue(ref(db, 'SYNCTEXT/publicNotes'), (snap) => {
    if (!snap.exists()) return cb([])
    const list = Object.values(snap.val() || {}) as { id: string; title: string; sharedAt: number }[]
    cb(list.sort((a, b) => b.sharedAt - a.sharedAt))
  })
}

// --- simple lock hash (not encryption) ---
export function lockHash(password: string): string {
  let h = 0
  for (let i = 0; i < password.length; i++) h = ((h << 5) - h + password.charCodeAt(i)) | 0
  return `lock_${(h >>> 0).toString(16)}`
}

// --- real client-side encryption (AES-GCM + PBKDF2) ---
function toBase64(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
}
function fromBase64(s: string): ArrayBuffer {
  const bin = atob(s)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return arr.buffer
}

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 150000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptContent(content: string, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt)
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(content))
  return { cipher: toBase64(cipher), iv: toBase64(iv.buffer), salt: toBase64(salt.buffer) }
}

export async function decryptContent(cipher: string, iv: string, salt: string, password: string) {
  const key = await deriveKey(password, new Uint8Array(fromBase64(salt)))
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(fromBase64(iv)) }, key, fromBase64(cipher))
  return new TextDecoder().decode(plain)
}

// --- import / export ---
export function importTxt(text: string): Note['columns'] {
  return [{ id: String(Date.now()), title: 'Imported', cards: text.split('\n').filter(Boolean).map((line, i) => ({ id: `c${i}`, text: line })) }]
}

export function exportNote(note: Note, fmt: 'txt' | 'md' | 'html' | 'json') {
  const columns = note.columns.map((c) => `# ${c.title}\n${c.cards.map((x) => `- ${x.text}`).join('\n')}`).join('\n\n')
  if (fmt === 'json') return JSON.stringify(note, null, 2)
  if (fmt === 'html') return `<h1>${note.title}</h1><div>${note.content}</div>${columns.replace(/\n/g, '<br>')}`
  if (fmt === 'md') return `# ${note.title}\n\n${note.content}\n\n${columns}`
  return `${note.title}\n\n${note.content}\n\n${columns}`
}
