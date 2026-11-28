import { useEffect, useRef, useState } from 'react'
import { Download, FileText, LockKeyhole } from 'lucide-react'
import { ensureSharedSnapshot, watchSharedNote, type SharedNote } from '../lib/share'
import { watchRoom } from '../lib/rooms'
import type { RoomData } from '../types'
import { applyMarkColors, sanitizeHtml } from '../lib/sanitize'

export default function SharedNoteView({ pin }: { pin: string }) {
  const [shared, setShared] = useState<SharedNote | null>(null)
  const [snapshot, setSnapshot] = useState<SharedNote | null>(null)
  const [room, setRoom] = useState<RoomData | null>(null)
  const [ready, setReady] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    setReady(false)
    const un1 = watchSharedNote(pin, (n) => {
      if (!alive) return
      setShared(n)
      setReady(true)
    })
    const un2 = watchRoom(pin, (r) => {
      if (!alive) return
      const roomData = r.meta ? r : null
      setRoom(roomData)
      const tab = roomData?.tabs?.[0]
      if (tab) {
        void ensureSharedSnapshot(
          pin,
          tab.title && tab.title !== 'Untitled' ? tab.title : `Note ${pin}`,
          roomData?.members?.[0]?.name || 'SyncText',
          tab.content || '',
          tab.type || 'text',
        ).then((snap) => { if (alive) setSnapshot(snap) })
      } else {
        setReady(true)
      }
    })
    return () => { alive = false; un1(); un2() }
  }, [pin])

  // Prefer the live share record so the Update action shows immediately.
  const frozen = shared || snapshot
  const content = frozen?.content || ''
  const type = frozen?.type || 'text'
  const title = frozen?.title || `Note ${pin}`
  const sharedBy = frozen?.sharedBy || 'SyncText'
  const sharedAt = frozen?.sharedAt || room?.meta?.createdAt || Date.now()

  useEffect(() => applyMarkColors(bodyRef.current), [content])

  function downloadTxt() {
    const text = content.replace(/<[^>]+>/g, '')
    const blob = new Blob([`${title}\n\n${text}`], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${(title || `note-${pin}`).replace(/[^\w\- ]/g, '')}.txt`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="h-full overflow-auto bg-surface text-[#0a1124] dark:text-white">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-8 py-4 border-b border-black/5 dark:border-white/10 bg-white/90 dark:bg-[#0a1124]/90 backdrop-blur">
        <div className="flex flex-col leading-none">
          <span className="text-xl font-black tracking-tighter" style={{ fontFamily: "'Outfit', sans-serif" }}>SYNCTEXT<span className="text-brand">.</span></span>
          <span className="text-[9px] font-black uppercase tracking-[0.25em] text-brand mt-1">by PVLM</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={downloadTxt} disabled={!content} title="Download as .txt" className="h-9 px-3 rounded-full bg-black/5 dark:bg-white/10 text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 disabled:opacity-40"><Download size={13} /> <span className="hidden sm:inline">Download .txt</span></button>
          <a href={location.pathname} className="h-9 px-5 rounded-full bg-brand text-white text-[9px] font-black uppercase tracking-widest flex items-center">Try SyncText</a>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-10">
        {!ready || (room && !frozen) ? (
          <p className="text-xs opacity-40 uppercase tracking-widest font-black">Loading note…</p>
        ) : !frozen ? (
          <div className="text-center py-20">
            <FileText className="mx-auto mb-4 opacity-30" size={40} />
            <h2 className="text-lg font-black">Note not found</h2>
            <p className="text-xs opacity-50 mt-2">This link may have been removed or is no longer shared.</p>
          </div>
        ) : (
          <>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight break-words">{title}</h1>

            <div className="mt-8 p-5 sm:p-8 rounded-2xl bg-white dark:bg-[#0d152b] border border-black/5 dark:border-white/10 shadow-sm">
              {content ? (
                type === 'rich' ? (
                  <div ref={bodyRef} className="shared-note-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(content) }} />
                ) : (
                  <pre className="whitespace-pre-wrap font-mono text-[13px] leading-6 break-words">{content}</pre>
                )
              ) : (
                <p className="text-xs opacity-40 italic">This note is empty.</p>
              )}
            </div>

            <div className="mt-6 flex items-start gap-2 p-4 rounded-xl bg-brand/5 text-[11px] leading-relaxed opacity-70">
              <LockKeyhole size={14} className="shrink-0 mt-0.5 text-brand" />
              <span>This is a read-only snapshot. Later edits in the main editor do not change this shared note. Text only — no editing, tabs or file sharing.</span>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
