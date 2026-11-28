import { push, ref, remove, set } from 'firebase/database'
import { db } from './firebase'
import type { RoomFile } from '../types'

function filesRef(pin: string) {
  return ref(db, `SYNCTEXT/projects/${pin}/files`)
}

export async function addRoomFile(pin: string, file: File, uploadedBy: string, dataUrl: string, mime = file.type || 'application/octet-stream') {
  const listRef = filesRef(pin)
  const newRef = push(listRef)
  const meta: RoomFile = {
    id: newRef.key || String(Date.now()),
    name: file.name,
    url: dataUrl,
    mime,
    size: file.size,
    uploadedBy,
    uploadedAt: Date.now(),
  }
  await set(newRef, meta)
  return meta
}

export async function deleteRoomFile(pin: string, id: string) {
  await remove(ref(db, `SYNCTEXT/projects/${pin}/files/${id}`))
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
