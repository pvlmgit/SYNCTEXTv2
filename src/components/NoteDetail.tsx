import { useEffect, useRef, useState } from 'react'
import {
  Archive, ArrowLeft, Bold, Check, Code2, Eraser, Heading1, Heading2,
  ImagePlus, Italic, Link2, List, ListOrdered, Lock, Minus, MoreVertical,
  Pin, Quote, Strikethrough, Trash2, Type, Underline, Users, X,
} from 'lucide-react'
import type { AppUser, Note } from '../types'
import { decryptContent, deleteNote, encryptContent, exportNote, saveNote } from '../lib/notes'
import { applyMarkColors, sanitizeHtml } from '../lib/sanitize'
import Modal from './modals/Modal'

interface Props {
  user: AppUser
  note: Note
  onBack: () => void
  onToast: (m: string) => void
}

const COLORS = ['', '#fef3c7', '#dcfce7', '#dbeafe', '#fae8ff', '#ffe4e6', '#e2e8f0']

export default function NoteDetail({ user, note, onBack, onToast }: Props) {
  const [draft, setDraft] = useState<Note>({ ...note, columns: note.columns || [], labels: note.labels || [], collaborators: note.collaborators || {} })
  const [password, setPassword] = useState('')
  const [unlocked, setUnlocked] = useState(!note.cipher)
  const [status, setStatus] = useState<'saved' | 'saving'>('saved')
  const [showSettings, setShowSettings] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formats, setFormats] = useState<Record<string, boolean>>({})
  const bodyRef = useRef<HTMLDivElement>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  const imageRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef(password)

  useEffect(() => { passwordRef.current = password }, [password])

  useEffect(() => setDraft({ ...note, columns: note.columns || [], labels: note.labels || [], collaborators: note.collaborators || {} }), [note])

  useEffect(() => {
    if (unlocked && bodyRef.current) {
      const html = draft.content.startsWith('<') ? draft.content : `<div>${draft.content.replace(/\n/g, '<br>')}</div>`
      if (bodyRef.current.innerHTML !== html) {
        bodyRef.current.innerHTML = sanitizeHtml(html)
        applyMarkColors(bodyRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, draft.id])

  async function persist(next: Note) {
    let out = next
    if (next.privacy === 'private' && passwordRef.current) {
      const enc = await encryptContent(next.content || '', passwordRef.current)
      out = { ...next, content: '', ...enc }
    }
    await saveNote(out)
  }

  function patch(p: Partial<Note>) {
    const next = { ...draft, ...p, updatedAt: Date.now() }
    setDraft(next)
    setStatus('saving')
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      void persist(next).then(() => setStatus('saved'))
    }, 500)
  }

  function bodyInput() {
    if (!bodyRef.current) return
    patch({ content: sanitizeHtml(bodyRef.current.innerHTML) })
  }

  function cmd(c: string, v?: string) {
    bodyRef.current?.focus()
    document.execCommand(c, false, v)
    bodyInput()
    updateFormats()
  }

  function updateFormats() {
    setFormats({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      strikeThrough: document.queryCommandState('strikeThrough'),
      insertUnorderedList: document.queryCommandState('insertUnorderedList'),
      insertOrderedList: document.queryCommandState('insertOrderedList'),
    })
  }

  async function insertImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const data = await new Promise<string>((res) => {
      const r = new FileReader()
      r.onload = () => res(String(r.result))
      r.readAsDataURL(file)
    })
    cmd('insertHTML', `<img src="${data}" style="max-width:100%;border-radius:12px" />`)
    e.target.value = ''
  }

  async function unlock() {
    if (!password) return
    setBusy(true)
    try {
      if (draft.cipher && draft.iv && draft.salt) {
        const plain = await decryptContent(draft.cipher, draft.iv, draft.salt, password)
        passwordRef.current = password
        setDraft({ ...draft, content: plain })
      }
      setUnlocked(true)
      onToast('Note unlocked')
    } catch { onToast('Wrong password or corrupted note') }
    finally { setBusy(false) }
  }

  async function setPrivacy(privacy: 'normal' | 'private', pass: string) {
    if (!pass) return onToast('Enter a password first')
    setBusy(true)
    try {
      passwordRef.current = pass
      if (privacy === 'private') {
        const enc = await encryptContent(draft.content || '', pass)
        patch({ privacy: 'private', locked: true, passwordHash: undefined, content: '', ...enc })
      } else {
        let plain = draft.content || ''
        if (draft.cipher && draft.iv && draft.salt) plain = await decryptContent(draft.cipher, draft.iv, draft.salt, pass)
        patch({ privacy: 'normal', locked: false, passwordHash: undefined, cipher: undefined, iv: undefined, salt: undefined, content: plain })
      }
      onToast(privacy === 'private' ? 'Encrypted with your password' : 'Encryption removed')
      setShowSettings(false)
    } finally { setBusy(false) }
  }

  const fmt = (key: string, label: string, icon: React.ReactNode, action: () => void) => (
    <button onClick={action} title={label} className={`w-8 h-8 rounded-lg flex items-center justify-center ${formats[key] ? 'bg-brand text-white' : 'bg-black/5 dark:bg-white/5 opacity-70 hover:opacity-100'}`}>{icon}</button>
  )

  if (!unlocked) {
    return (
      <div className="h-full flex flex-col bg-surface">
        <header className="h-14 flex items-center gap-2 px-4 border-b border-black/5 dark:border-white/10"><button onClick={onBack} className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><ArrowLeft size={16} /></button><span className="font-black">{draft.title}</span></header>
        <div className="flex-1 flex items-center justify-center px-5">
          <div className="w-full max-w-sm text-center">
            <Lock size={30} className="mx-auto text-brand mb-4" />
            <h2 className="text-lg font-black">This note is locked</h2>
            <p className="text-xs opacity-50 mt-2 mb-5">{draft.privacy === 'private' ? 'Encrypted — password required to decrypt.' : 'Enter the password to view.'}</p>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void unlock()} placeholder="Password" className="w-full h-11 px-4 rounded-xl bg-white dark:bg-[#0a1124] border border-black/10 dark:border-white/10 outline-none focus:border-brand" />
            <button onClick={() => void unlock()} disabled={busy} className="mt-3 w-full h-11 rounded-xl bg-brand text-white text-[10px] font-black uppercase tracking-widest">{busy ? 'Unlocking…' : 'Unlock'}</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col bg-surface" style={{ background: draft.color || undefined }}>
      <header className="min-h-14 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1 border-b border-black/5 dark:border-white/10">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><ArrowLeft size={16} /></button>
          <button onClick={() => patch({ pinned: !draft.pinned })} className={`w-8 h-8 rounded-full flex items-center justify-center ${draft.pinned ? 'text-brand' : 'opacity-50'}`}><Pin size={15} /></button>
          <span className="text-[9px] font-black uppercase tracking-widest opacity-40 flex items-center gap-1">{status === 'saving' ? 'Saving…' : <><Check size={11} /> Saved</>}</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="relative">
            <button onClick={() => setShowMore(!showMore)} title="More" className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><MoreVertical size={14} /></button>
            {showMore && (
              <div className="absolute right-0 top-9 z-40 w-44 p-1.5 rounded-xl bg-white dark:bg-[#0d152b] border border-black/10 dark:border-white/10 shadow-xl">
                <button onClick={() => { setShowSettings(true); setShowMore(false) }} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><Users size={12} /> Collaborators</button>
                <button onClick={() => { patch({ archived: true }); onBack() }} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><Archive size={12} /> Archive</button>
                <button onClick={() => { setShowSettings(true); setShowMore(false) }} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><MoreVertical size={12} /> Settings</button>
                <button onClick={() => { void deleteNote(user.uid, draft.id); onBack() }} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold text-red-500 rounded-lg hover:bg-red-500/10"><Trash2 size={12} /> Delete</button>
                <a href={URL.createObjectURL(new Blob([exportNote(draft, 'txt')], { type: 'text/plain' }))} download={`${draft.title}.txt`} className="w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10">Export</a>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="shrink-0 flex items-center gap-1 px-3 sm:px-5 py-2 overflow-x-auto border-b border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
        {fmt('h1', 'Heading 1', <Heading1 size={13} />, () => cmd('formatBlock', 'h1'))}
        {fmt('h2', 'Heading 2', <Heading2 size={13} />, () => cmd('formatBlock', 'h2'))}
        {fmt('p', 'Normal text', <Type size={13} />, () => cmd('formatBlock', 'p'))}
        <span className="w-px h-5 bg-black/10 dark:bg-white/10 mx-1 shrink-0" />
        {fmt('bold', 'Bold', <Bold size={13} />, () => cmd('bold'))}
        {fmt('italic', 'Italic', <Italic size={13} />, () => cmd('italic'))}
        {fmt('underline', 'Underline', <Underline size={13} />, () => cmd('underline'))}
        {fmt('strikeThrough', 'Strikethrough', <Strikethrough size={13} />, () => cmd('strikeThrough'))}
        <span className="w-px h-5 bg-black/10 dark:bg-white/10 mx-1 shrink-0" />
        {fmt('insertUnorderedList', 'Bulleted list', <List size={13} />, () => cmd('insertUnorderedList'))}
        {fmt('insertOrderedList', 'Numbered list', <ListOrdered size={13} />, () => cmd('insertOrderedList'))}
        <button onClick={() => { const u = window.prompt('Link URL'); if (u) cmd('createLink', u) }} title="Insert link" className="w-8 h-8 rounded-lg bg-black/5 dark:bg-white/5 flex items-center justify-center opacity-70 shrink-0"><Link2 size={13} /></button>
        <button onClick={() => imageRef.current?.click()} title="Insert image" className="w-8 h-8 rounded-lg bg-black/5 dark:bg-white/5 flex items-center justify-center opacity-70 shrink-0"><ImagePlus size={13} /></button>
        <button onClick={() => cmd('formatBlock', 'pre')} title="Code block" className="w-8 h-8 rounded-lg bg-black/5 dark:bg-white/5 flex items-center justify-center opacity-70 shrink-0"><Code2 size={13} /></button>
        <button onClick={() => cmd('formatBlock', 'blockquote')} title="Quote" className="w-8 h-8 rounded-lg bg-black/5 dark:bg-white/5 flex items-center justify-center opacity-70 shrink-0"><Quote size={13} /></button>
        <button onClick={() => cmd('insertHorizontalRule')} title="Divider" className="w-8 h-8 rounded-lg bg-black/5 dark:bg-white/5 flex items-center justify-center opacity-70 shrink-0"><Minus size={13} /></button>
        <button onClick={() => cmd('removeFormat')} title="Clear formatting" className="w-8 h-8 rounded-lg bg-black/5 dark:bg-white/5 flex items-center justify-center opacity-70 shrink-0"><Eraser size={13} /></button>
        <input ref={imageRef} type="file" accept="image/*" className="hidden" onChange={insertImage} />
      </div>

      <div className="flex-1 overflow-auto p-4">
          <input value={draft.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Title" className="w-full text-2xl sm:text-3xl font-black bg-transparent outline-none mb-3" />
          <div
            ref={bodyRef}
            contentEditable
            suppressContentEditableWarning
            onInput={bodyInput}
            onKeyUp={updateFormats}
            onMouseUp={updateFormats}
            data-placeholder="Take a note..."
            className="note-rich-body min-h-40 text-sm leading-7 outline-none"
          />
      </div>

      {showSettings && (
        <Modal title="Note settings" onClose={() => setShowSettings(false)} wide>
          <div className="space-y-4">
            <div>
              <div className="text-[9px] font-black uppercase tracking-widest opacity-50 mb-2">Privacy</div>
              <div className="flex gap-2">
                <button onClick={() => { if (draft.cipher) void setPrivacy('normal', password); else { patch({ privacy: 'normal', locked: false, passwordHash: undefined, cipher: undefined, iv: undefined, salt: undefined }); setShowSettings(false) } }} className="h-9 flex-1 rounded-xl bg-black/5 dark:bg-white/5 text-[9px] font-black uppercase">Normal</button>
                <button onClick={() => void setPrivacy('private', password)} disabled={busy} className="h-9 flex-1 rounded-xl bg-black/5 dark:bg-white/5 text-[9px] font-black uppercase">Lock</button>
                <button onClick={() => void setPrivacy('private', password)} disabled={busy} className="h-9 flex-1 rounded-xl bg-brand text-white text-[9px] font-black uppercase">Private encrypt</button>
              </div>
            </div>
            <div>
              <div className="text-[9px] font-black uppercase tracking-widest opacity-50 mb-2">Password / recovery key</div>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Used for lock + encryption" className="w-full h-10 px-3 rounded-xl bg-black/5 dark:bg-white/5 outline-none text-xs" />
              <p className="text-[10px] opacity-40 mt-1">Save this password — encrypted notes cannot be recovered without it.</p>
            </div>
            <div>
              <div className="text-[9px] font-black uppercase tracking-widest opacity-50 mb-2">Labels</div>
              <input value={(draft.labels || []).join(', ')} onChange={(e) => patch({ labels: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="work, ideas, personal" className="w-full h-10 px-3 rounded-xl bg-black/5 dark:bg-white/5 outline-none text-xs" />
            </div>
            <div>
              <div className="text-[9px] font-black uppercase tracking-widest opacity-50 mb-2">Public share</div>
              <button onClick={() => { if (draft.privacy === 'private') return onToast('Encrypted notes cannot be shared publicly'); patch({ shared: !draft.shared, sharedAt: Date.now() }) }} className="h-9 w-full rounded-xl bg-brand/10 text-brand text-[9px] font-black uppercase">Share publicly</button>
            </div>
            <div>
              <div className="text-[9px] font-black uppercase tracking-widest opacity-50 mb-2">Collaborators (email)</div>
              <div className="flex gap-2">
                <input id="collab-email" type="email" placeholder="name@email.com" className="flex-1 h-10 px-3 rounded-xl bg-black/5 dark:bg-white/5 outline-none text-xs" />
                <button onClick={() => { const v = (document.getElementById('collab-email') as HTMLInputElement).value; if (v) patch({ collaborators: { ...draft.collaborators, [v]: { email: v, since: Date.now() } } }) }} className="h-10 px-4 rounded-xl bg-brand text-white text-[9px] font-black uppercase">Invite</button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
