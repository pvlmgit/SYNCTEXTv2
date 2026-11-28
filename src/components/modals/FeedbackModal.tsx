import { useState } from 'react'
import { push, ref as dbRef, set } from 'firebase/database'
import { db } from '../../lib/firebase'
import type { AppUser } from '../../types'
import Modal from './Modal'

export default function FeedbackModal({ user, onClose, requireLogin, onToast }: { user: AppUser | null; onClose: () => void; requireLogin: () => boolean; onToast: (m: string) => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function send() {
    if (!requireLogin()) return
    if (text.trim().length < 3) return onToast('Please write a short message')
    setBusy(true)
    try {
      const r = dbRef(db, `SYNCTEXT/feedbackByUser`)
      const next = push(r)
      await set(next, {
        to: 'pvlm.contact@gmail.com',
        text: text.trim(),
        uid: user!.uid,
        name: user!.displayName,
        email: user!.email,
        createdAt: Date.now(),
      })
      const subject = encodeURIComponent('SyncText PRO feedback')
      const body = encodeURIComponent(`${text.trim()}\n\nFrom: ${user!.displayName} ${user!.email || ''}`)
      window.location.href = `mailto:pvlm.contact@gmail.com?subject=${subject}&body=${body}`
      onToast('Thanks for the feedback!')
      setText('')
      onClose()
    } catch (e) {
      onToast(`Could not send: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Send Feedback" onClose={onClose}>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder="Tell us what could be better…" className="w-full rounded-xl bg-black/[0.03] dark:bg-white/5 border border-black/10 dark:border-white/10 p-4 text-xs outline-none focus:border-brand resize-none" />
      <button onClick={send} disabled={busy} className="mt-4 w-full h-11 rounded-xl bg-brand text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-50">
        {busy ? 'Sending…' : 'Send Feedback'}
      </button>
    </Modal>
  )
}
