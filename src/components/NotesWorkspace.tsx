import { useEffect, useMemo, useRef, useState } from 'react'
import { Archive, FileText, Grid2X2, List, Plus, Search, Settings2, Tag, Trash2, Undo2, X } from 'lucide-react'
import type { AppUser, Note } from '../types'
import { deleteNote, importTxt, newNote, saveNote, watchNotes } from '../lib/notes'
import NoteDetail from './NoteDetail'
import NoteCard from './NoteCard'
import Modal from './modals/Modal'

interface Props {
  user: AppUser | null
  onBack: () => void
  onToast: (m: string) => void
  onOpenLogin: () => void
}

type Section = 'notes' | 'archive' | 'trash'

export default function NotesWorkspace({ user, onBack, onToast, onOpenLogin }: Props) {
  const [notes, setNotes] = useState<Note[]>([])
  const [section, setSection] = useState<Section>('notes')
  const [activeLabel, setActiveLabel] = useState<string | null>(null)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Note | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [sort, setSort] = useState<'recent' | 'title'>('recent')
  const [labels, setLabels] = useState<string[]>(() => JSON.parse(localStorage.getItem('note-labels') || '[]'))
  const [lastDeleted, setLastDeleted] = useState<Note | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!user) return
    return watchNotes(user.uid, setNotes)
  }, [user])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'n' && user) { e.preventDefault(); void create() }
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, notes])

  const allLabels = useMemo(() => Array.from(new Set([...labels, ...notes.flatMap((n) => n.labels || [])])), [labels, notes])

  const filtered = useMemo(() => {
    let list = notes.filter((n) => {
      if (section === 'archive') return n.archived && !n.trashed
      if (section === 'trash') return n.trashed
      if (n.trashed || n.archived) return false
      if (activeLabel) return (n.labels || []).includes(activeLabel)
      return true
    })
    const q = search.toLowerCase().trim()
    if (q) list = list.filter((n) =>
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      (n.labels || []).some((l) => l.toLowerCase().includes(q)) ||
      (n.columns || []).some((c) => (c.cards || []).some((t) => t.text.toLowerCase().includes(q))) ||
      !!n.image)
    if (sort === 'title') list = [...list].sort((a, b) => a.title.localeCompare(b.title))
    else list = [...list].sort((a, b) => b.updatedAt - a.updatedAt)
    return list
  }, [notes, section, activeLabel, search, sort])

  const pinned = filtered.filter((n) => n.pinned)
  const others = filtered.filter((n) => !n.pinned)

  if (!user) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-6 bg-surface">
        <FileText size={40} className="text-brand mb-4" />
        <h2 className="text-xl font-black">Notes</h2>
        <p className="text-xs opacity-50 mt-2 mb-5 max-w-xs">Sign in with Google to store notes online and sync across devices.</p>
        <button onClick={onOpenLogin} className="h-11 px-6 rounded-xl bg-brand text-white text-[10px] font-black uppercase tracking-widest">Sign in with Google</button>
        <button onClick={onBack} className="mt-4 text-[9px] font-black uppercase tracking-widest opacity-40">Back</button>
      </div>
    )
  }

  const u = user as AppUser

  async function create() {
    const note = newNote(u)
    setSelected(note)
    await saveNote(note)
  }

  function patchNote(n: Note, p: Partial<Note>) {
    void saveNote({ ...n, ...p, updatedAt: Date.now() })
  }

  async function importFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const note = newNote(u, file.name.replace(/\.txt$/i, ''))
    note.content = text
    note.columns = importTxt(text)
    await saveNote(note)
    onToast('Text imported')
    e.target.value = ''
  }

  function remove(n: Note) {
    setLastDeleted(n)
    patchNote(n, { trashed: true, deletedAt: Date.now() })
  }
  function undoDelete() {
    if (!lastDeleted) return
    patchNote(lastDeleted, { trashed: false, deletedAt: undefined })
    setLastDeleted(null)
    onToast('Note restored')
  }
  function createLabel() {
    const v = window.prompt('New label')
    if (!v) return
    const next = [...labels, v.trim()]
    setLabels(next)
    localStorage.setItem('note-labels', JSON.stringify(next))
  }

  const heading = section === 'archive' ? 'Archive' : section === 'trash' ? 'Trash' : activeLabel ? `# ${activeLabel}` : 'All notes'
  const countFor = (id: string) => {
    if (id === 'notes') return notes.filter((n) => !n.trashed && !n.archived).length
    if (id === 'archive') return notes.filter((n) => n.archived && !n.trashed).length
    if (id === 'trash') return notes.filter((n) => n.trashed).length
    return 0
  }

  return (
    <div className="h-full flex flex-col bg-surface overflow-hidden">
      {!selected && <header className="shrink-0 flex flex-wrap items-center gap-2 px-3 sm:px-6 py-2 border-b border-black/5 dark:border-white/10 bg-white dark:bg-[#0a1124]">
        <button onClick={onBack} className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><X size={16} /></button>
        <span className="text-base font-black tracking-tight">Notes</span>
        <div className="order-3 sm:order-none w-full sm:w-auto sm:flex-1 sm:max-w-lg flex items-center gap-2 h-9 px-3 rounded-full bg-black/5 dark:bg-white/5">
          <Search size={14} className="opacity-40" />
          <input ref={searchRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notes…" className="flex-1 bg-transparent outline-none text-xs" />
          {search && <button onClick={() => setSearch('')} className="opacity-40"><X size={12} /></button>}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => setView(view === 'grid' ? 'list' : 'grid')} className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center">{view === 'grid' ? <List size={15} /> : <Grid2X2 size={15} />}</button>
          <button onClick={() => setShowSettings(true)} className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><Settings2 size={15} /></button>
          <button onClick={() => setSection('notes')} title="Profile" className="w-8 h-8 rounded-full bg-brand text-white flex items-center justify-center overflow-hidden text-[10px] font-black">
            {user.photoURL ? <img src={user.photoURL} alt="" className="w-full h-full object-cover" /> : user.displayName.charAt(0).toUpperCase()}
          </button>
        </div>
      </header>}

      <main className="flex-1 overflow-y-auto bg-surface">
        <div className="max-w-6xl mx-auto p-3 sm:p-6">
          {!selected && <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4 -mx-1 px-1">
            {([['notes', FileText, 'Notes'], ['archive', Archive, 'Archive'], ['trash', Trash2, 'Trash']] as const).map(([id, Icon, label]) => (
              <button key={id} onClick={() => { setSection(id); setActiveLabel(null) }} className={`shrink-0 h-8 px-3 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 ${section === id && !activeLabel ? 'bg-brand text-white' : 'bg-white dark:bg-white/5 opacity-60'}`}><Icon size={11} /> {label} · {countFor(id)}</button>
            ))}
            {allLabels.map((l) => (
              <button key={l} onClick={() => { setSection('notes'); setActiveLabel(l) }} className={`shrink-0 h-8 px-3 rounded-full text-[9px] font-black uppercase tracking-widest ${activeLabel === l ? 'bg-brand text-white' : 'bg-white dark:bg-white/5 opacity-60'}`}># {l}</button>
            ))}
            <button onClick={createLabel} className="shrink-0 h-8 px-3 rounded-full text-[9px] font-black uppercase tracking-widest opacity-40 flex items-center gap-1"><Tag size={10} /> Label</button>
          </div>}

          {selected ? (
            <NoteDetail user={u} note={selected} onBack={() => setSelected(null)} onToast={onToast} />
          ) : (
            <>
              <h1 className="text-lg font-black mb-3">{heading}</h1>
              {pinned.length > 0 && (
                <section className="mb-6">
                  <h2 className="text-[9px] font-black uppercase tracking-widest opacity-40 mb-2">Pinned</h2>
                  <div className={view === 'grid' ? 'columns-1 sm:columns-2 lg:columns-3 xl:columns-4' : 'space-y-2'}>
                    {pinned.map((n) => <NoteCard key={n.id} note={n} onOpen={() => setSelected(n)} onPatch={(p) => patchNote(n, p)} onDelete={() => remove(n)} onUndoDelete={undoDelete} />)}
                  </div>
                </section>
              )}
              <section>
                <h2 className="text-[9px] font-black uppercase tracking-widest opacity-40 mb-2">{pinned.length ? 'Other notes' : 'Notes'}</h2>
                {others.length === 0 ? (
                  <div className="text-center py-14 opacity-40"><FileText className="mx-auto mb-3" size={30} /><p className="text-xs font-black uppercase tracking-widest">Nothing here</p></div>
                ) : view === 'grid' ? (
                  <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4">
                    {others.map((n) => <NoteCard key={n.id} note={n} onOpen={() => setSelected(n)} onPatch={(p) => patchNote(n, p)} onDelete={() => remove(n)} onUndoDelete={undoDelete} />)}
                  </div>
                ) : (
                  <div className="space-y-2">{others.map((n) => <NoteCard key={n.id} note={n} onOpen={() => setSelected(n)} onPatch={(p) => patchNote(n, p)} onDelete={() => remove(n)} onUndoDelete={undoDelete} />)}</div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      {!selected && <button onClick={() => void create()} className="fixed bottom-5 right-5 z-20 w-14 h-14 rounded-2xl bg-brand text-white shadow-lg flex items-center justify-center"><Plus size={24} /></button>}

      {lastDeleted && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#0a1124] dark:bg-white text-white dark:text-[#0a1124] text-[10px] font-black uppercase tracking-widest flex items-center gap-3 shadow-xl animate-toast-up">
          Moved to trash
          <button onClick={undoDelete} className="flex items-center gap-1 text-brand"><Undo2 size={12} /> Undo</button>
        </div>
      )}

      <input ref={fileRef} type="file" accept=".txt,text/plain" className="hidden" onChange={importFile} />

      {showSettings && (
        <Modal title="Notes settings" onClose={() => setShowSettings(false)}>
          <div className="space-y-3 text-xs">
            <div className="text-[9px] font-black uppercase tracking-widest opacity-50">Sort</div>
            <div className="flex gap-2">{(['recent', 'title'] as const).map((s) => <button key={s} onClick={() => setSort(s)} className={`h-9 flex-1 rounded-xl text-[9px] font-black uppercase ${sort === s ? 'bg-brand/10 text-brand' : 'bg-black/5 dark:bg-white/5'}`}>{s}</button>)}</div>
            <div className="text-[9px] font-black uppercase tracking-widest opacity-50 mt-4">View</div>
            <div className="flex gap-2">{(['grid', 'list'] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`h-9 flex-1 rounded-xl text-[9px] font-black uppercase ${view === v ? 'bg-brand/10 text-brand' : 'bg-black/5 dark:bg-white/5'}`}>{v}</button>)}</div>
            <button onClick={() => fileRef.current?.click()} className="mt-4 w-full h-10 rounded-xl bg-black/5 dark:bg-white/5 text-[9px] font-black uppercase tracking-widest">Import .txt</button>
            <p className="text-[10px] opacity-40">Shortcuts: N new note, / search. Notes follow the SyncText theme.</p>
          </div>
        </Modal>
      )}
    </div>
  )
}
