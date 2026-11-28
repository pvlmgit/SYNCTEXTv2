import { useCallback, useEffect, useState } from 'react'
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth'
import { auth } from './lib/firebase'
import { decodeSharedToken } from './lib/share'
import { applySettings, getAlias, isLightMode, loadSettings, saveSettings, type Settings } from './lib/settings'
import Landing from './components/Landing'
import Editor from './components/Editor'
import LoginModal from './components/modals/LoginModal'
import ProfileModal from './components/modals/ProfileModal'
import ProjectsModal from './components/modals/ProjectsModal'
import FileShareModal from './components/modals/FileShareModal'
import QrModal from './components/modals/QrModal'
import PinModal from './components/modals/PinModal'
import FeedbackModal from './components/modals/FeedbackModal'
import ShareModal from './components/modals/ShareModal'
import PublicNotesModal from './components/modals/PublicNotesModal'
import SharedNoteView from './components/SharedNoteView'
import NotesWorkspace from './components/NotesWorkspace'
import AliasModal from './components/modals/AliasModal'
import SettingsModal from './components/modals/SettingsModal'
import ConfirmModal from './components/modals/ConfirmModal'
import type { AppUser } from './types'

export type ModalName =
  | 'login' | 'profile' | 'projects' | 'files' | 'qr' | 'pin' | 'feedback' | 'settings' | 'share' | 'publicNotes' | null

function toAppUser(u: FirebaseUser | null): AppUser | null {
  if (!u) return null
  return {
    uid: u.uid,
    displayName: u.displayName || 'Google User',
    email: u.email,
    photoURL: u.photoURL,
  }
}

const USER_CACHE = 'synctext-user-cache'

function cachedUser(): AppUser | null {
  try { const raw = localStorage.getItem(USER_CACHE); return raw ? JSON.parse(raw) : null } catch { return null }
}

export default function App() {
  const [user, setUser] = useState<AppUser | null>(cachedUser)
  const [pin, setPin] = useState<string | null>(null)
  const [sharedPin, setSharedPin] = useState<string | null>(() => {
    const params = new URLSearchParams(location.search)
    const shared = params.get('shared')
    if (shared && shared !== '1') return decodeSharedToken(shared)
    if (shared === '1') {
      const room = params.get('room')
      if (/^\d{6}$/.test(room || '')) return room
      return sessionStorage.getItem('synctext-shared-pin')
    }
    return null
  })
  const [modal, setModal] = useState<ModalName>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [alias, setAliasState] = useState<string | null>(getAlias)
  const [showAlias, setShowAlias] = useState(() => !getAlias())
  const [confirmExit, setConfirmExit] = useState(false)
  const [notesOpen, setNotesOpen] = useState(() => new URLSearchParams(location.search).has('note'))

  useEffect(() => {
    const apply = (u: FirebaseUser | null) => {
      const next = toAppUser(u)
      setUser(next)
      if (next) localStorage.setItem(USER_CACHE, JSON.stringify(next))
      else localStorage.removeItem(USER_CACHE)
    }
    const unsub = onAuthStateChanged(auth, apply)
    const onResume = () => { if (document.visibilityState === 'visible') apply(auth.currentUser) }
    document.addEventListener('visibilitychange', onResume)
    window.addEventListener('focus', onResume)
    return () => { unsub(); document.removeEventListener('visibilitychange', onResume); window.removeEventListener('focus', onResume) }
  }, [])
  useEffect(() => applySettings(settings), [settings])

  useEffect(() => {
    // Keep the room code out of the address bar on public read-only links so
    // visitors can't copy it to enter the editable room.
    if (sharedPin && new URLSearchParams(location.search).has('room')) {
      sessionStorage.setItem('synctext-shared-pin', sharedPin)
      history.replaceState(null, '', `${location.pathname}?shared=1`)
    }
  }, [sharedPin])

  useEffect(() => {
    const room = new URLSearchParams(location.search).get('room')
    if (/^\d{6}$/.test(room || '')) {
      localStorage.setItem('synctext_room', room!)
      setPin(room)
    } else {
      localStorage.removeItem('synctext_room')
    }
  }, [])

  useEffect(() => {
    const onPop = () => {
      if (!pin) return
      setConfirmExit(true)
      history.pushState({ room: pin }, '', `?room=${pin}`)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [pin])

  const notify = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800)
  }, [])

  const enterRoom = useCallback((nextPin: string) => {
    history.pushState({ room: nextPin }, '', `?room=${nextPin}`)
    localStorage.setItem('synctext_room', nextPin)
    setPin(nextPin)
  }, [])

  const leaveRoom = useCallback(() => {
    history.pushState({}, '', location.pathname)
    localStorage.removeItem('synctext_room')
    setPin(null)
  }, [])

  const updateSettings = useCallback((next: Settings) => {
    setSettings(next)
    saveSettings(next)
  }, [])

  // Dark/light button only changes the base appearance. The theme's accent
  // (and any custom colors) are left untouched.
  const toggleTheme = useCallback(() => {
    updateSettings({ ...settings, mode: isLightMode(settings) ? 'dark' : 'light' })
  }, [settings, updateSettings])

  const requireLogin = useCallback(() => {
    if (!user) {
      setModal('login')
      return false
    }
    return true
  }, [user])

  const dark = !isLightMode(settings)
  const displayName = user?.displayName || alias || 'Anonymous'

  if (sharedPin) return <SharedNoteView pin={sharedPin} />
  if (notesOpen) return <NotesWorkspace user={user} onBack={() => setNotesOpen(false)} onToast={notify} onOpenLogin={() => setModal('login')} />

  return (
    <div className="h-[100dvh] w-screen bg-surface text-[#0a1124] dark:text-white overflow-hidden">
      {pin ? (
        <Editor
          pin={pin}
          user={user}
          displayName={displayName}
          dark={dark}
          settings={settings}
          onToggleTheme={toggleTheme}
          onLeave={leaveRoom}
          onOpenModal={setModal}
          onToast={notify}
          onRequestExit={() => setConfirmExit(true)}
        />
      ) : (
        <Landing
          user={user}
          dark={dark}
          displayName={displayName}
          onToggleTheme={toggleTheme}
          onEnterRoom={enterRoom}
          onOpenNotes={() => setNotesOpen(true)}
          onOpenModal={setModal}
          onToast={notify}
        />
      )}

      {modal === 'login' && <LoginModal onClose={() => setModal(null)} onToast={notify} />}
      {modal === 'profile' && <ProfileModal user={user} onClose={() => setModal(null)} onOpenModal={setModal} onToast={notify} onEnterRoom={enterRoom} />}
      {modal === 'projects' && <ProjectsModal user={user} onClose={() => setModal(null)} onEnterRoom={enterRoom} onToast={notify} />}
      {modal === 'files' && pin && <FileShareModal pin={pin} user={user} onClose={() => setModal(null)} requireLogin={requireLogin} onToast={notify} />}
      {modal === 'qr' && <QrModal pin={pin} onClose={() => setModal(null)} />}
      {modal === 'pin' && pin && <PinModal pin={pin} onClose={() => setModal(null)} onToast={notify} />}
      {modal === 'feedback' && <FeedbackModal user={user} onClose={() => setModal(null)} requireLogin={requireLogin} onToast={notify} />}
      {modal === 'settings' && <SettingsModal settings={settings} onChange={updateSettings} onClose={() => setModal(null)} />}
      {modal === 'share' && pin && <ShareModal pin={pin} title={`Room ${pin}`} user={user} onClose={() => setModal(null)} onEnterRoom={enterRoom} onToast={notify} />}
      {modal === 'publicNotes' && <PublicNotesModal user={user} onClose={() => setModal(null)} onToast={notify} onEnterRoom={enterRoom} />}

      {showAlias && !user && <AliasModal onDone={(name) => { setAliasState(name); setShowAlias(false); notify(`Welcome, ${name}`) }} />}
      {confirmExit && (
        <ConfirmModal
          title="Leave room?"
          message="You are about to leave this room. Your unsaved changes may be lost when everyone leaves."
          confirmLabel="Leave room"
          danger
          onConfirm={leaveRoom}
          onClose={() => setConfirmExit(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[500] px-5 py-3 rounded-2xl bg-[#0a1124] dark:bg-white text-white dark:text-[#0a1124] text-xs font-bold shadow-2xl animate-toast-up">
          {toast}
        </div>
      )}
    </div>
  )
}
