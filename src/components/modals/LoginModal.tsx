import { useState } from 'react'
import { signInWithPopup } from 'firebase/auth'
import { auth, googleProvider } from '../../lib/firebase'
import Modal from './Modal'

export default function LoginModal({ onClose, onToast }: { onClose: () => void; onToast: (m: string) => void }) {
  const [busy, setBusy] = useState(false)

  async function login() {
    setBusy(true)
    try {
      await signInWithPopup(auth, googleProvider)
      onToast('Signed in with Google')
      onClose()
    } catch (e) {
      const err = e as { code?: string; message?: string }
      if (err.code === 'auth/unauthorized-domain') {
        onToast(`Unauthorized domain. Add ${location.hostname} in Firebase Auth → Authorized domains.`)
      } else {
        onToast(`Google login failed: ${err.message || 'unknown error'}`)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Sign in" onClose={onClose}>
      <div className="text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-brand/10 flex items-center justify-center text-brand font-black text-xl mb-4">S</div>
        <h3 className="text-lg font-black tracking-tight">Save your work</h3>
        <p className="text-xs opacity-50 mt-2 mb-6">Sign in with Google to save projects to your account and access them from any device.</p>
        <button onClick={login} disabled={busy} className="w-full h-11 rounded-xl bg-brand text-white text-[10px] font-black uppercase tracking-widest hover:opacity-90 disabled:opacity-50">
          {busy ? 'Signing in…' : 'Continue with Google'}
        </button>
        <p className="text-[10px] opacity-40 mt-4 leading-relaxed">Anonymous sessions are temporary. Rooms expire when everyone leaves.</p>
      </div>
    </Modal>
  )
}
