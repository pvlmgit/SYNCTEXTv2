import { signOut } from 'firebase/auth'
import { FolderOpen, Globe2, LogOut, MessageSquare, UserRound } from 'lucide-react'
import { auth } from '../../lib/firebase'
import type { AppUser } from '../../types'
import type { ModalName } from '../../App'
import Modal from './Modal'

interface Props {
  user: AppUser | null
  onClose: () => void
  onOpenModal: (m: ModalName) => void
  onToast: (m: string) => void
  onEnterRoom: (pin: string) => void
}

export default function ProfileModal({ user, onClose, onOpenModal, onToast }: Props) {
  return (
    <Modal title="Profile" onClose={onClose} wide>
      <div className="flex items-center gap-4 mb-6">
        {user?.photoURL ? (
          <img src={user.photoURL} alt="" className="w-14 h-14 rounded-2xl object-cover" />
        ) : (
          <div className="w-14 h-14 rounded-2xl bg-brand/10 flex items-center justify-center text-brand"><UserRound size={24} /></div>
        )}
        <div className="min-w-0">
          <div className="font-black text-base truncate">{user?.displayName || 'Guest'}</div>
          <div className="text-[11px] opacity-50 truncate">{user?.email || 'Anonymous session'}</div>
        </div>
      </div>

      <div className="space-y-2">
        <button onClick={() => onOpenModal('publicNotes')} className="w-full h-11 flex items-center gap-3 px-4 rounded-xl bg-black/[0.03] dark:bg-white/5 text-[10px] font-black uppercase tracking-widest hover:opacity-70">
          <Globe2 size={15} /> View shared notes
        </button>
        <button onClick={() => onOpenModal('projects')} className="w-full h-11 flex items-center gap-3 px-4 rounded-xl bg-black/[0.03] dark:bg-white/5 text-[10px] font-black uppercase tracking-widest hover:opacity-70">
          <FolderOpen size={15} /> Saved Projects
        </button>
        <button onClick={() => onOpenModal('feedback')} className="w-full h-11 flex items-center gap-3 px-4 rounded-xl bg-black/[0.03] dark:bg-white/5 text-[10px] font-black uppercase tracking-widest hover:opacity-70">
          <MessageSquare size={15} /> Send Feedback
        </button>
        <button onClick={async () => { await signOut(auth); onToast('Signed out'); onClose() }} className="w-full h-11 flex items-center gap-3 px-4 rounded-xl bg-red-500/10 text-red-500 text-[10px] font-black uppercase tracking-widest hover:opacity-70">
          <LogOut size={15} /> Sign Out
        </button>
      </div>
    </Modal>
  )
}
