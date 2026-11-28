import { useEffect, useState } from 'react'
import { FolderOpen, Trash2 } from 'lucide-react'
import { watchSavedProjects } from '../../lib/projects'
import { deleteProjectRef, roomExists } from '../../lib/rooms'
import type { AppUser, SavedProjectRef } from '../../types'
import Modal from './Modal'

interface Props {
  user: AppUser | null
  onClose: () => void
  onEnterRoom: (pin: string) => void
  onToast: (m: string) => void
}

export default function ProjectsModal({ user, onClose, onEnterRoom, onToast }: Props) {
  const [projects, setProjects] = useState<SavedProjectRef[]>([])
  const [shown, setShown] = useState(6)

  useEffect(() => {
    if (!user?.email) return
    return watchSavedProjects(user.email, setProjects)
  }, [user])

  async function openProject(p: SavedProjectRef) {
    if (!(await roomExists(p.id))) return onToast('This saved project is no longer available')
    onEnterRoom(p.id)
    onClose()
  }

  return (
    <Modal title="Saved Projects" onClose={onClose} wide>
      {!user ? (
        <p className="text-xs opacity-50 text-center py-6">Sign in with Google to see your saved projects.</p>
      ) : projects.length === 0 ? (
        <div className="text-center py-8 opacity-40">
          <FolderOpen className="mx-auto mb-3" size={28} />
          <p className="text-xs font-bold uppercase tracking-widest">No saved projects yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {projects.slice(0, shown).map((p) => (
            <div key={p.id} className="flex items-center gap-3 p-3 rounded-xl bg-black/[0.03] dark:bg-white/5">
              <FolderOpen size={16} className="text-brand shrink-0" />
              <button onClick={() => openProject(p)} className="flex-1 text-left min-w-0">
                <div className="text-xs font-black truncate">{p.title}</div>
                <div className="text-[10px] opacity-40">{new Date(p.savedAt).toLocaleDateString()} · room {p.id}</div>
              </button>
              <button onClick={() => deleteProjectRef(user.email!, p.id)} className="w-8 h-8 rounded-full hover:bg-red-500/10 text-red-500 flex items-center justify-center"><Trash2 size={13} /></button>
            </div>
          ))}
          {projects.length > shown && (
            <button onClick={() => setShown((n) => n + 6)} className="w-full h-10 rounded-xl bg-black/5 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest">Show more · {projects.length - shown} left</button>
          )}
          {shown > 6 && (
            <button onClick={() => setShown(6)} className="w-full h-9 rounded-xl text-[10px] font-black uppercase tracking-widest opacity-40">Show less</button>
          )}
        </div>
      )}
    </Modal>
  )
}
