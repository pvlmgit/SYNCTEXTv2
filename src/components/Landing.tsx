import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ExternalLink, FileText, KeyRound, LogIn, Moon, Plus, Settings2, ShieldCheck, Sun, UserRound } from 'lucide-react'
import { createRoom, generatePin, roomExists, watchStats } from '../lib/rooms'
import { sharedNoteUrl, watchSharedNotes, type SharedNote } from '../lib/share'
import Reveal from './Reveal'
import type { AppUser } from '../types'
import type { ModalName } from '../App'

interface Props {
  user: AppUser | null
  dark: boolean
  displayName: string
  onToggleTheme: () => void
  onEnterRoom: (pin: string) => void
  onOpenNotes: () => void
  onOpenModal: (m: ModalName) => void
  onToast: (msg: string) => void
}

export default function Landing({ user, dark, displayName, onToggleTheme, onEnterRoom, onOpenNotes, onOpenModal, onToast }: Props) {
  const [code, setCode] = useState('')
  const [joinError, setJoinError] = useState('')
  const [stats, setStats] = useState({ active: 0, total: 0 })
  const [publicNotes, setPublicNotes] = useState<SharedNote[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => watchStats(setStats), [])
  useEffect(() => watchSharedNotes(setPublicNotes), [])

  async function handleCreate() {
    setBusy(true)
    try {
      const pin = generatePin()
      await createRoom(pin, user)
      sessionStorage.setItem(`synctext-unlocked-${pin}`, '1')
      onEnterRoom(pin)
    } catch (e) {
      onToast(`Failed to create room: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    setJoinError('')
    if (!/^\d{6}$/.test(code)) {
      setJoinError('Enter the 6-digit room PIN first.')
      return
    }
    setBusy(true)
    try {
      if (!(await roomExists(code))) {
        setJoinError('No room found with that PIN. Check it or create a new room.')
        return
      }
      onEnterRoom(code)
    } catch (err) {
      setJoinError(`Could not join: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="h-full flex flex-col overflow-y-auto">
      <header className="flex items-center justify-between gap-2 px-4 sm:px-10 py-4 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 live-dot shrink-0" />
          <div className="flex flex-col leading-tight">
            <span className="text-[9px] font-black uppercase tracking-[0.18em] opacity-60 whitespace-nowrap">{stats.active} Active</span>
            <span className="text-[9px] font-black uppercase tracking-[0.18em] opacity-40 whitespace-nowrap">{stats.total} Total</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button onClick={onToggleTheme} aria-label="Toggle theme" className="h-8 px-3 rounded-[var(--radius)] bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center gap-1.5 hover:opacity-70 transition text-[9px] font-black uppercase tracking-widest">
            {dark ? <Sun size={13} /> : <Moon size={13} />}<span>{dark ? 'Light' : 'Dark'}</span>
          </button>
          <button onClick={() => onOpenModal('settings')} aria-label="Settings" className="w-8 h-8 rounded-[var(--radius)] bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-center hover:opacity-70 transition"><Settings2 size={13} /></button>
          <button onClick={() => onOpenModal(user ? 'profile' : 'login')} className="h-8 px-3 sm:px-4 rounded-[var(--radius)] bg-brand text-white text-[9px] font-black uppercase tracking-[0.15em] hover:opacity-90 active:scale-95 transition flex items-center gap-2">
            {user?.photoURL ? <img src={user.photoURL} alt="" className="w-6 h-6 rounded-full object-cover" /> : user ? <UserRound size={14} /> : <LogIn size={12} />}
            {user ? (
              <>
                <span className="sm:hidden max-w-[90px] truncate">{displayName.split(' ')[0]}</span>
                <span className="hidden sm:inline max-w-none whitespace-nowrap">{displayName}</span>
              </>
            ) : <span>Login</span>}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-start sm:items-center justify-center px-4 sm:px-5 py-6">
        <div className="w-full max-w-md">
          <Reveal>
            <div className="text-center mb-7 sm:mb-9">
              <h1 className="text-4xl sm:text-6xl font-black tracking-tighter">SYNCTEXT<span className="text-brand">.</span></h1>
              <p className="mt-3 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.3em] sm:tracking-[0.4em] text-brand">Type · Edit · Sync</p>
              <p className="mt-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] opacity-40">Fast, secure, and real-time sync.</p>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <form onSubmit={handleJoin} className="space-y-3">
              <label className="text-[9px] font-black uppercase tracking-[0.2em] opacity-50 pl-1">Room Pin</label>
              <div className="relative">
                <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 opacity-30" size={16} />
                <input
                  value={code}
                  onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setJoinError('') }}
                  placeholder="000000"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  className="w-full h-12 pl-11 pr-4 font-mono text-base tracking-[0.35em] bg-white dark:bg-[#0a1124] border border-black/[0.08] dark:border-white/10 rounded-xl px-4 outline-none focus:border-brand transition text-center sm:text-left"
                />
              </div>
              {joinError && <p className="text-[10px] font-bold text-red-500 leading-relaxed px-1">{joinError}</p>}
              <button type="submit" disabled={busy || code.length !== 6} className="relative z-10 w-full h-11 bg-[#0a1124] dark:bg-white dark:text-[#0a1124] text-white rounded-[14px] text-[10px] font-black uppercase tracking-widest hover:opacity-90 active:scale-[.98] transition disabled:opacity-40">{busy ? 'Joining…' : 'Join Room'}</button>
            </form>
          </Reveal>

          <div className="flex items-center gap-4 my-5">
            <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
            <span className="text-[9px] font-black opacity-30">OR</span>
            <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
          </div>

          <Reveal delay={0.14}>
            <button onClick={handleCreate} disabled={busy} className="w-full h-11 bg-brand text-white rounded-[14px] text-[10px] font-black uppercase tracking-widest hover:opacity-90 active:scale-[.98] transition disabled:opacity-50 flex items-center justify-center gap-2">
              <Plus size={14} /> Create New Room
            </button>
            <div className="mt-4 flex justify-center gap-2">
            </div>
          </Reveal>

          <Reveal delay={0.2}>
            <div className="mt-7 sm:mt-9 p-4 rounded-2xl bg-black/[0.02] dark:bg-black/20 border border-black/5 dark:border-white/[0.05]">
              <div className="flex items-center gap-2 mb-2">
                <ShieldCheck size={13} className="text-brand" />
                <span className="text-[9px] font-black uppercase tracking-[0.2em]">Privacy Note</span>
              </div>
              <p className="text-[11px] leading-relaxed opacity-50">
                SyncText rooms are temporary and synced in real time. Rooms expire when everyone leaves. Anonymous sessions are not permanently saved. Sign in to save your text securely. Your data stays private and is only accessible to people in your room.
              </p>
            </div>
          </Reveal>

          {publicNotes.length > 0 && (
            <Reveal delay={0}>
              <div className="mt-6 p-4 rounded-2xl bg-black/[0.02] dark:bg-black/20 border border-black/5 dark:border-white/[0.05]">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[9px] font-black uppercase tracking-[0.2em]">Public shared notes · {publicNotes.length}</span>
                  <span className="text-[9px] font-black uppercase tracking-widest text-brand">Read only</span>
                </div>
                <div className="space-y-2">
                  {publicNotes.slice(0, 12).map((n) => (
                    <a key={n.pin} href={sharedNoteUrl(n.pin)} className="flex items-center gap-2 p-2.5 rounded-xl bg-white/60 dark:bg-white/5 hover:opacity-80">
                      <FileText size={13} className="text-brand shrink-0" />
                      <span className="flex-1 min-w-0 truncate text-[11px] font-bold">{n.title}</span>
                      <ExternalLink size={12} className="opacity-40 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </Reveal>
          )}
        </div>
      </main>
    </div>
  )
}
