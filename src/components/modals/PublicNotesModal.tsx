import { useEffect, useState } from 'react'
import { ExternalLink, FileText, Lock, Pencil, Trash2 } from 'lucide-react'
import { forkSharedNote, makePrivate, sharedNoteUrl, unshareNote, watchSharedNotes, type SharedNote } from '../../lib/share'
import { createRoom } from '../../lib/rooms'
import { saveProjectRef } from '../../lib/projects'
import type { AppUser } from '../../types'
import Modal from './Modal'

interface Props {
  user: AppUser | null
  onClose: () => void
  onToast: (m: string) => void
  onEnterRoom: (pin: string) => void
}

type IconType = typeof ExternalLink

function Action({ icon: Icon, label, onClick, href, tone = 'plain' }: {
  icon: IconType
  label: string
  onClick?: () => void
  href?: string
  tone?: 'plain' | 'brand' | 'danger'
}) {
  const color = tone === 'brand' ? 'bg-brand/10 text-brand' : tone === 'danger' ? 'bg-red-500/10 text-red-500' : 'bg-black/5 dark:bg-white/10'
  const cls = `flex-1 min-w-0 flex flex-col items-center justify-center gap-1 py-2 rounded-lg ${color}`
  const inner = <><Icon size={16} /><span className="text-[9px] font-black uppercase tracking-widest leading-none">{label}</span></>
  return href
    ? <a href={href} target="_blank" rel="noreferrer" className={cls}>{inner}</a>
    : <button onClick={onClick} className={cls}>{inner}</button>
}

export default function PublicNotesModal({ user, onClose, onToast, onEnterRoom }: Props) {
  const [notes, setNotes] = useState<SharedNote[]>([])

  useEffect(() => watchSharedNotes(setNotes), [])

  async function editNote(n: SharedNote) {
    if (!user) return onToast('Sign in to edit')
    const copyPin = await forkSharedNote(user, n, createRoom, saveProjectRef)
    sessionStorage.setItem(`synctext-fork-${copyPin}`, n.pin)
    onEnterRoom(copyPin)
    onClose()
  }

  return (
    <Modal title="Shared notes" onClose={onClose} wide>
      <p className="text-xs opacity-50 mb-4">Public links to your notes. Editing the original won't change these until you update.</p>
      {notes.length === 0 ? (
        <p className="text-xs opacity-40 text-center py-8">No shared notes yet.</p>
      ) : (
        <div className="space-y-2">
          {notes.map((n) => (
            <div key={n.pin} className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/5">
              <div className="flex items-center gap-2">
                <FileText size={15} className="text-brand shrink-0" />
                <span className="flex-1 min-w-0 text-xs font-black truncate">{n.title}</span>
                <span className="text-[9px] opacity-40">{new Date(n.sharedAt).toLocaleDateString()}</span>
              </div>
              <div className="flex gap-1.5 mt-3">
                <Action icon={ExternalLink} label="Open" href={sharedNoteUrl(n.pin)} />
                <Action icon={Pencil} label="Edit" tone="brand" onClick={() => void editNote(n)} />
                <Action icon={Lock} label="Private" onClick={() => { void makePrivate(n.pin); onToast('Note is now private') }} />
                <Action icon={Trash2} label="Delete" tone="danger" onClick={() => { void unshareNote(n.pin); onToast('Shared note deleted') }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
