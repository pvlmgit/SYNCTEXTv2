import { useState } from 'react'
import { Archive, CheckSquare, Lock, MoreVertical, Pin, Trash2, Users } from 'lucide-react'
import type { Note } from '../types'

interface Props {
  note: Note
  onOpen: () => void
  onPatch: (patch: Partial<Note>) => void
  onDelete: () => void
  onUndoDelete: () => void
}

export default function NoteCard({ note, onOpen, onPatch, onDelete, onUndoDelete }: Props) {
  const [menu, setMenu] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const preview = note.content.replace(/<[^>]+>/g, ' ').slice(0, 120)
  const tasks = (note.columns || []).flatMap((c) => c.cards || [])

  return (
    <div
      className="relative break-inside-avoid mb-3 rounded-2xl border border-black/5 dark:border-white/10 shadow-sm hover:shadow-md transition p-4 cursor-pointer"
      style={{ background: note.color || 'var(--panel)' }}
      onClick={() => setExpanded(!expanded)}
    >
      <div onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <button onClick={onOpen} className="flex-1 min-w-0 text-left">
            <div className="flex items-center gap-1.5">
              {note.pinned && <Pin size={12} className="text-brand" />}
              {(note.locked || note.privacy === 'private') && <Lock size={12} className="opacity-50" />}
              <h3 className="font-black text-sm truncate">{note.title || 'Untitled'}</h3>
            </div>
          </button>
          <div className="relative">
            <button onClick={() => setMenu(!menu)} className="w-6 h-6 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><MoreVertical size={14} /></button>
            {menu && (
              <div className="absolute right-0 top-7 z-30 w-40 p-1.5 rounded-xl bg-white dark:bg-[#0d152b] border border-black/10 dark:border-white/10 shadow-xl">
                <button onClick={() => { onPatch({ pinned: !note.pinned }); setMenu(false) }} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><Pin size={12} /> {note.pinned ? 'Unpin' : 'Pin'}</button>
                <button onClick={() => { onOpen(); setMenu(false) }} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><Users size={12} /> Collaborator</button>
                <button onClick={() => { onPatch({ archived: true }); setMenu(false) }} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><Archive size={12} /> Archive</button>
                <button onClick={() => { onDelete(); setMenu(false); onUndoDelete() }} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold text-red-500 rounded-lg hover:bg-red-500/10"><Trash2 size={12} /> Delete</button>
              </div>
            )}
          </div>
        </div>

        <button onClick={onOpen} className="block w-full text-left">
          {note.image && <img src={note.image} alt="" className="w-full h-28 object-cover rounded-xl mb-2 mt-2" />}
          {preview && <p className={`text-xs opacity-60 mt-2 leading-relaxed ${expanded ? '' : 'line-clamp-3'}`}>{preview}</p>}
          {tasks.length > 0 && (
            <div className="mt-2 space-y-1">
              {tasks.slice(0, expanded ? undefined : 3).map((t) => (
                <div key={t.id} className="flex items-center gap-1.5 text-[11px] opacity-60"><CheckSquare size={11} /> {t.text}</div>
              ))}
              {!expanded && tasks.length > 3 && <div className="text-[10px] opacity-40">+{tasks.length - 3} more</div>}
            </div>
          )}
        </button>

        <div className="flex flex-wrap items-center gap-1 mt-3">
          {note.labels?.map((l) => <span key={l} className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-brand/10 text-brand">{l}</span>)}
          <span className="text-[8px] font-bold opacity-30 ml-auto">{new Date(note.updatedAt).toLocaleDateString()}</span>
        </div>

      </div>
    </div>
  )
}
