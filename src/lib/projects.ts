import { onValue, ref, set } from 'firebase/database'
import { db } from './firebase'
import { emailKey } from './rooms'
import type { SavedProjectRef } from '../types'

export async function saveProjectRef(email: string, pin: string, title: string) {
  await set(ref(db, `SYNCTEXT/users/${emailKey(email)}/savedProjects/${pin}`), {
    id: pin,
    title: title.trim() || `Room ${pin}`,
    savedAt: Date.now(),
  } as SavedProjectRef)
}

export function watchSavedProjects(email: string | null | undefined, cb: (projects: SavedProjectRef[]) => void) {
  const r = ref(db, `SYNCTEXT/users/${emailKey(email)}/savedProjects`)
  return onValue(r, (snap) => {
    if (!snap.exists()) return cb([])
    const data = snap.val() as Record<string, SavedProjectRef>
    cb(Object.values(data || {}).sort((a, b) => b.savedAt - a.savedAt))
  })
}
