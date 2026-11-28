import { useState } from 'react'
import { Copy, Lock } from 'lucide-react'
import { setSecurityPin } from '../../lib/rooms'
import Modal from './Modal'

export default function PinModal({ pin, onClose, onToast }: { pin: string; onClose: () => void; onToast: (m: string) => void }) {
  const [code, setCode] = useState('')

  return (
    <Modal title="Room PIN & Security" onClose={onClose}>
      <div className="text-center mb-6">
        <div className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mb-2">Room PIN</div>
        <div className="font-mono text-4xl font-bold tracking-[0.3em]">{pin}</div>
        <button onClick={async () => { await navigator.clipboard.writeText(pin); onToast('Room PIN copied') }} className="mt-3 text-[10px] font-black uppercase tracking-widest text-brand flex items-center justify-center gap-1.5">
          <Copy size={12} /> Copy PIN
        </button>
      </div>
      <div className="border-t border-black/5 dark:border-white/10 pt-5">
        <label className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 block mb-2">Optional access code</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" inputMode="numeric" className="flex-1 h-14 rounded-xl bg-black/[0.03] dark:bg-white/5 border border-black/10 dark:border-white/10 px-4 outline-none font-mono text-lg tracking-widest" />
          <button onClick={async () => { await setSecurityPin(pin, code || undefined); if (code) sessionStorage.setItem(`synctext-unlocked-${pin}`, '1'); onToast(code ? 'Access code set' : 'Access code removed'); onClose() }} className="h-14 px-5 rounded-xl bg-brand text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
            <Lock size={13} /> Set
          </button>
        </div>
      </div>
    </Modal>
  )
}
