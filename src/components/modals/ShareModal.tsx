import { useEffect, useState } from 'react'
import { Check, Copy, Globe2, Trash2 } from 'lucide-react'
import { sharedNoteUrl, shareNote, unshareNote, updateSharedSnapshot, watchSharedNotes, type SharedNote } from '../../lib/share'
import { watchRoom } from '../../lib/rooms'
import type { AppUser } from '../../types'
import Modal from './Modal'

interface Props {
  pin: string
  title: string
  user: AppUser | null
  onClose: () => void
  onEnterRoom: (pin: string) => void
  onToast: (m: string) => void
}

export default function ShareModal({ pin, title, user, onClose, onEnterRoom, onToast }: Props) {
  const [notes, setNotes] = useState<SharedNote[]>([])
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [content, setContent] = useState('')
  const [type, setType] = useState<'text' | 'code' | 'rich'>('text')
  const url = sharedNoteUrl(pin)
  const existing = notes.find((n) => n.pin === pin)

  useEffect(() => watchSharedNotes(setNotes), [])
  useEffect(() => watchRoom(pin, (room) => {
    const tab = room.tabs[0]
    if (tab) {
      setContent(tab.content || '')
      setType(tab.type || 'text')
    }
  }), [pin])

  async function makePermanent() {
    setBusy(true)
    try {
      await shareNote(pin, title, user, content, type)
      onToast('Note is now shared and permanently available')
    } catch (e) {
      onToast(`Could not share: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  async function updateShared() {
    setBusy(true)
    try {
      await updateSharedSnapshot(pin, title, existing?.sharedBy || user?.displayName || 'Anonymous', content, type, user?.uid)
      onToast('Shared note updated to current content')
    } catch (e) {
      onToast(`Could not update: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(url)
    setCopied(true)
    onToast('Share link copied')
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <Modal title="Share notes" onClose={onClose} wide>
      <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 mb-5">
        <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest opacity-50 mb-2"><Globe2 size={13} /> Public link for this note</div>
        <div className="flex gap-2">
          <input readOnly value={url} className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-white dark:bg-[#0a1124] border border-black/10 dark:border-white/10 font-mono text-[10px] outline-none" />
          <button onClick={copy} className="h-10 px-3 rounded-lg bg-brand text-white text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5">
            {copied ? <Check size={13} /> : <Copy size={13} />} Copy
          </button>
        </div>
        <button onClick={makePermanent} disabled={busy} className="mt-3 w-full h-10 rounded-lg bg-brand/10 text-brand text-[9px] font-black uppercase tracking-widest disabled:opacity-50">
          {busy ? 'Sharing…' : 'Share public'}
        </button>
        {existing && (
          <button onClick={updateShared} disabled={busy} className="mt-2 w-full h-10 rounded-lg bg-black/5 dark:bg-white/5 text-[9px] font-black uppercase tracking-widest opacity-70 hover:opacity-100 disabled:opacity-40">
            Update shared note to current content
          </button>
        )}
        <p className="text-[10px] opacity-40 mt-2 leading-relaxed">Shared notes are frozen snapshots: editing the main note later will NOT change what people see. They open in a read-only notes view — text only, no editing, no tabs and no file sharing. Anyone with the link can read them, even after everyone leaves the room.</p>
      </div>
    </Modal>
  )
}
