import { useState } from 'react'
import { Lock } from 'lucide-react'
import { verifySecurityPin } from '../../lib/rooms'
import Modal from './Modal'

export default function PinGateModal({ pin, onUnlocked, onExit, onToast }: { pin: string; onUnlocked: () => void; onExit: () => void; onToast: (m: string) => void }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!/^\d{6}$/.test(code)) return onToast('Enter the 6-digit room PIN')
    setBusy(true)
    try {
      if (!(await verifySecurityPin(pin, code))) return onToast('Incorrect room PIN')
      sessionStorage.setItem(`synctext-unlocked-${pin}`, '1')
      onUnlocked()
    } catch (e) {
      onToast(`Could not verify: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Private room" onClose={onExit}>
      <div className="text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-brand/10 flex items-center justify-center text-brand mb-4"><Lock size={24} /></div>
        <h3 className="text-lg font-black">Room {pin} is private</h3>
        <p className="text-xs opacity-50 mt-2 mb-5">Enter the access PIN set by the room owner to continue.</p>
        <input autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={(e) => e.key === 'Enter' && void submit()} placeholder="000000" inputMode="numeric" className="w-full h-12 rounded-xl bg-black/[0.03] dark:bg-white/5 border border-black/10 dark:border-white/10 text-center font-mono text-xl tracking-[0.4em] outline-none focus:border-brand" />
        <button onClick={() => void submit()} disabled={busy} className="mt-4 w-full h-11 rounded-xl bg-brand text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-50">{busy ? 'Checking…' : 'Unlock room'}</button>
        <button onClick={onExit} className="mt-3 text-[10px] font-black uppercase tracking-widest opacity-40 hover:opacity-80">Leave room</button>
      </div>
    </Modal>
  )
}
