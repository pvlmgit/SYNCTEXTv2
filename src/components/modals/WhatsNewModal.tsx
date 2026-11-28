import { Sparkles } from 'lucide-react'
import { VERSION } from '../../lib/settings'
import Modal from './Modal'

const ITEMS = [
  'Choose a name or alias when joining anonymously',
  'Room link now updates in the address bar',
  'Rename tabs, live typing indicators, and "who is typing"',
  '10 all-in-one pastel presets — switching themes keeps your dark/light mode',
  'Mono, Terminal and Default presets added',
  'Share notes with a permanent public link',
  'Live "Typing now" panel and synctext.pvlm.site links',
  'Rich editor highlight button with accent background',
  'Corner radius now styles popups and modals too',
  'Private-room PIN gate and confirmation prompts',
  'Scroll reveal animations and better mobile layout',
  'Manage shared notes in your Profile — open, edit, update, make private or delete',
  'Undo / redo per word, and mobile mode dropdown',
]

export default function WhatsNewModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title={`What's new · v${VERSION}`} onClose={onClose}>
      <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-2xl bg-brand/10 flex items-center justify-center text-brand"><Sparkles size={20} /></div>
        <div>
          <h3 className="font-black text-base">SyncText PRO updated</h3>
          <p className="text-[10px] opacity-50 uppercase tracking-widest">New version is live</p>
        </div>
      </div>
      <ul className="space-y-2">
        {ITEMS.map((i) => (
          <li key={i} className="flex gap-2 text-xs opacity-75 leading-relaxed">
            <span className="text-brand font-black">•</span><span>{i}</span>
          </li>
        ))}
      </ul>
      <button onClick={onClose} className="mt-6 w-full h-11 rounded-xl bg-brand text-white text-[10px] font-black uppercase tracking-widest">Got it</button>
    </Modal>
  )
}
