import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, Bold, Check, ChevronDown, ClipboardPaste, Code2, Copy, Download, Eraser,
  FileText, FolderOpen, Italic, Link2, List, Lock, Menu, Moon, MoreVertical, Pencil, Plus,
  Monitor, Play, QrCode, Redo2, RefreshCw, Save, Settings2, Share2, Smartphone, Sun, Tablet, Trash2, Underline, Undo2, UserRound, X,
} from 'lucide-react'
import {
  announcePresence, clearTyping, defaultTabs, emailKey, leaveRoom, setSavedFlag, setTyping,
  tabUid, updateTabs, watchRoom, watchTyping,
} from '../lib/rooms'
import type { Settings } from '../lib/settings'
import { applyMarkColors, sanitizeHtml } from '../lib/sanitize'
import { saveProjectRef } from '../lib/projects'
import { updateSharedSnapshot } from '../lib/share'
import { shareUrl, sharedNoteUrl } from '../lib/share'
import type { AppUser, RoomData, Tab, TabType } from '../types'
import type { ModalName } from '../App'
import ConfirmModal from './modals/ConfirmModal'
import FileViewModal from './modals/FileViewModal'
import PinGateModal from './modals/PinGateModal'
import Reveal from './Reveal'

interface Props {
  pin: string
  user: AppUser | null
  displayName: string
  dark: boolean
  settings: Settings
  onToggleTheme: () => void
  onLeave: () => void
  onOpenModal: (m: ModalName) => void
  onToast: (m: string) => void
  onRequestExit: () => void
}

interface ConfirmState {
  title: string
  message: string
  label: string
  danger?: boolean
  action: () => void
}

const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|`[^`]*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:const|let|var|function|return|if|else|for|while|class|new|import|from|export|default|async|await|try|catch|true|false|null|undefined)\b|\b\d+(?:\.\d+)?\b)/g

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const LANG_TOKENS: Record<string, RegExp> = {
  javascript: TOKEN,
  html: /(<!--[\s\S]*?-->|<\/?[A-Za-z][\w-]*|[A-Za-z-]+(?==)|"(?:[^"\\]|\\.)*"|'[^']*')/g,
  css: /(\/\*[\s\S]*?\*\/|[.#]?[A-Za-z][\w-]*(?=\s*:)|#[0-9a-fA-F]{3,8}\b|-?\b\d+(?:\.\d+)?(?:px|rem|em|%)?\b|"(?:[^"\\]|\\.)*")/g,
  python: /(#[^\n]*|"""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:def|class|return|if|elif|else|for|while|import|from|as|try|except|with|lambda|True|False|None|and|or|not|in|is)\b|\b\d+(?:\.\d+)?\b)/g,
  json: /("(?:\\.|[^"\\])*"\s*:|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?\b|"(?:\\.|[^"\\])*")/g,
}

function detectCodeKind(code: string): 'html' | 'css' | 'js' {
  if (/^\s*<!doctype|<\/?[A-Za-z][\w-]*(?:\s|\/?>)/.test(code)) return 'html'
  if (/@media|:root|\b(?:body|html)\s*\{|[.#]?[\w-]+\s*\{[^}]*:/m.test(code)) return 'css'
  return 'js'
}

function highlight(code: string, lang = 'javascript') {
  const pattern = LANG_TOKENS[lang] || TOKEN
  let out = ''
  let last = 0
  for (const m of code.matchAll(pattern)) {
    const i = m.index ?? 0
    out += escapeHtml(code.slice(last, i))
    const t = m[0]
    let cls = 'tok-key'
    if (lang === 'python' && t.startsWith('#')) cls = 'tok-com'
    else if (/^(\/\/|\/\*|<!--)/.test(t)) cls = 'tok-com'
    else if (/^["'`]/.test(t)) cls = 'tok-str'
    else if (/^-?\d/.test(t)) cls = 'tok-num'
    else if (/^<\/?/.test(t)) cls = 'tok-fn'
    out += `<span class="${cls}">${escapeHtml(t)}</span>`
    last = i + t.length
  }
  return out + escapeHtml(code.slice(last)) + '\n'
}

export default function Editor({ pin, user, displayName, dark, settings, onToggleTheme, onLeave, onOpenModal, onToast, onRequestExit }: Props) {
  const [room, setRoom] = useState<RoomData | null>(null)
  const [tabs, setTabs] = useState<Tab[]>(defaultTabs())
  const [activeId, setActiveId] = useState('')
  const [sidebar, setSidebar] = useState(settings.showSidebar)
  const [copied, setCopied] = useState(false)
  const [typing, setTypingNames] = useState<string[]>([])
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [viewFile, setViewFile] = useState<import('../types').RoomFile | null>(null)
  const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({})
  const [showToolbarMenu, setShowToolbarMenu] = useState(false)
  const [showModeMenu, setShowModeMenu] = useState(false)
  const [showTopMenu, setShowTopMenu] = useState(false)
  const [runOutput, setRunOutput] = useState<string[] | null>(null)
  const [runView, setRunView] = useState<'preview' | null>(null)
  const [splitRatio, setSplitRatio] = useState(50)
  const [consoleHeight, setConsoleHeight] = useState(160)
  const [previewState, setPreviewState] = useState<'split' | 'full' | 'min' | 'hidden'>('split')
  const [previewDevice, setPreviewDevice] = useState<'pc' | 'tablet' | 'mobile'>('pc')
  const [previewSource, setPreviewSource] = useState('')
  const splitRef = useRef<HTMLDivElement>(null)
  const runToken = useRef(0)

  const forkSource = sessionStorage.getItem(`synctext-fork-${pin}`)

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'synctext-run' && e.data.token === runToken.current) setRunOutput(e.data.lines as string[])
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])
  const undoStack = useRef<string[]>([])
  const redoStack = useRef<string[]>([])
  const historySnapshot = useRef<string | null>(null)
  const actionRowRef = useRef<HTMLDivElement>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const [gate, setGate] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const richRef = useRef<HTMLDivElement>(null)
  const preRef = useRef<HTMLPreElement>(null)
  const gutterRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const typingTimer = useRef<number | undefined>(undefined)
  const lastTyping = useRef(0)
  const tabsRef = useRef<Tab[]>([])

  const uid = user?.uid || tabUid()

  useEffect(() => {
    let first = true
    const unsub = watchRoom(pin, (data) => {
      setRoom(data)
      if (data.meta && !data.meta.securityPin) setGate(false)
      else if (data.meta?.securityPin && sessionStorage.getItem(`synctext-unlocked-${pin}`) !== '1') setGate(true)
      // Always apply incoming tabs. Firebase echoes our own write too, but
      // since the content is identical React makes no DOM/cursor change.
      if (data.tabs.length) {
        const current = tabsRef.current
        const same = current.length === data.tabs.length && current.every((t, i) => {
          const r = data.tabs[i]
          return r && t.id === r.id && t.content === r.content && t.type === r.type && t.title === r.title
        })
        if (!same) {
          setTabs(data.tabs)
          tabsRef.current = data.tabs
        }
        if (first || !data.tabs.some((t) => t.id === activeId)) {
          setActiveId(data.tabs[0].id)
          first = false
        }
      }
    })
    const unsubTyping = gate ? () => {} : watchTyping(pin, (entries) => setTypingNames(entries.filter((e) => e.uid !== uid).map((e) => e.name)))
    return () => {
      unsub(); unsubTyping()
      window.clearTimeout(typingTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, displayName, gate, uid])

  useEffect(() => {
    if (gate) return
    let removePresence: (() => void) | undefined
    void announcePresence(pin, { uid, displayName, email: user?.email || null, photoURL: user?.photoURL || null })
      .then((fn) => { removePresence = fn })
    return () => {
      removePresence?.()
      void clearTyping(pin, uid)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, user, displayName, gate])

  useEffect(() => setSidebar(settings.showSidebar), [settings.showSidebar])

  // On mobile, tapping anywhere outside the open sidebar closes it.
  useEffect(() => {
    if (!sidebar) return
    const onDown = (e: MouseEvent) => {
      if (window.innerWidth >= 640) return
      const t = e.target as HTMLElement
      if (t.closest('aside')) return
      if (t.closest('[data-sidebar-toggle]')) return
      setSidebar(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [sidebar])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
      const inEditor = document.activeElement === textareaRef.current || document.activeElement === richRef.current
      if (!inEditor) return
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId])

  const active = tabs.find((t) => t.id === activeId) || tabs[0] || defaultTabs()[0]
  const content = active?.content || ''
  const mode: TabType = active?.type || 'text'
  const members = room?.members || []
  const files = room?.files || []

  // Keep the rich editor in sync with remote content (but don't clobber the
  // caret while the local user is typing).
  const editingRef = useRef(false)
  const richIdle = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (mode === 'rich' && richRef.current && !editingRef.current && richRef.current.innerHTML !== content) {
      richRef.current.innerHTML = content
      applyMarkColors(richRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeId, content])

  const push = useCallback((next: Tab[]) => {
    tabsRef.current = next
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      void updateTabs(pin, tabsRef.current)
    }, 180)
  }, [pin])

  function signalTyping() {
    const now = Date.now()
    if (now - lastTyping.current > 900) {
      lastTyping.current = now
      void setTyping(pin, uid, displayName)
    }
    window.clearTimeout(typingTimer.current)
    typingTimer.current = window.setTimeout(() => void clearTyping(pin, uid), 2600)
  }

  function changeContent(value: string, record = true) {
    const base = tabsRef.current.length ? tabsRef.current : tabs
    const currentContent = base.find((t) => t.id === active.id)?.content || ''
    // Word-level history: record one step per word, not per keystroke.
    const wordBoundary = /\s$/.test(value) || /\s$/.test(currentContent) || value.length < currentContent.length
    if (record && value !== currentContent && (wordBoundary || historySnapshot.current === null)) {
      if (historySnapshot.current !== null && historySnapshot.current !== currentContent) {
        undoStack.current.push(historySnapshot.current)
        if (undoStack.current.length > 100) undoStack.current.shift()
      }
      redoStack.current = []
      historySnapshot.current = currentContent
    }
    const next = base.map((t) => (t.id === active.id ? { ...t, content: value } : t))
    setTabs(next)
    push(next)
    signalTyping()
  }

  function undo() {
    const base = tabsRef.current.length ? tabsRef.current : tabs
    const currentContent = base.find((t) => t.id === active.id)?.content || ''
    const prev = undoStack.current.pop()
    if (prev === undefined) return
    redoStack.current.push(currentContent)
    historySnapshot.current = prev
    changeContent(prev, false)
    onToast('Undo')
  }

  function redo() {
    const next = redoStack.current.pop()
    if (next === undefined) return
    const base = tabsRef.current.length ? tabsRef.current : tabs
    const currentContent = base.find((t) => t.id === active.id)?.content || ''
    undoStack.current.push(currentContent)
    historySnapshot.current = next
    changeContent(next, false)
    onToast('Redo')
  }

  function changeMode(next: TabType) {
    setRunView(null)
    const nextTabs = tabs.map((t) => (t.id === active.id ? { ...t, type: next } : t))
    setTabs(nextTabs)
    push(nextTabs)
  }

  function handleRichInput() {
    editingRef.current = true
    window.clearTimeout(richIdle.current)
    richIdle.current = window.setTimeout(() => { editingRef.current = false }, 800)
    if (!richRef.current) return
    changeContent(sanitizeHtml(richRef.current.innerHTML))
  }

  function handleRichPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault()
    const html = e.clipboardData.getData('text/html')
    const text = e.clipboardData.getData('text/plain')
    if (html) document.execCommand('insertHTML', false, sanitizeHtml(html))
    else document.execCommand('insertText', false, text)
    handleRichInput()
  }

  function handleTextPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const html = e.clipboardData.getData('text/html')
    if (!html) return
    e.preventDefault()
    const clean = sanitizeHtml(html)
    const next = tabs.map((t) => (t.id === active.id ? { ...t, type: 'rich' as TabType, content: clean } : t))
    setTabs(next)
    push(next)
    signalTyping()
    onToast('Formatted text pasted — switched to Rich mode')
  }

  function richCommand(cmd: string, value?: string) {
    richRef.current?.focus()
    document.execCommand(cmd, false, value)
    handleRichInput()
  }

  function clearFormatting() {
    if (!richRef.current) return
    richRef.current.focus()
    document.execCommand('removeFormat')
    document.execCommand('formatBlock', false, 'p')
    richRef.current.querySelectorAll('mark').forEach((m) => m.replaceWith(...Array.from(m.childNodes)))
    handleRichInput()
    updateFormats()
    onToast('Formatting cleared')
  }

  function updateFormats() {
    if (mode !== 'rich') return
    setActiveFormats({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      insertUnorderedList: document.queryCommandState('insertUnorderedList'),
    })
  }

  function addTab() {
    setConfirm({
      title: 'Add a new tab?',
      message: 'A new blank document will be added to this room and shared with everyone.',
      label: 'Add tab',
      action: () => {
        const tab: Tab = { id: String(Date.now()), title: `Doc ${tabs.length + 1}`, type: 'text', content: '' }
        const next = [...tabs, tab]
        setTabs(next)
        setActiveId(tab.id)
        push(next)
      },
    })
  }

  function closeTab(id: string) {
    if (tabs.length === 1) return onToast('At least one tab is required')
    setConfirm({
      title: 'Delete this tab?',
      message: `“${tabs.find((t) => t.id === id)?.title}” and its content will be removed for everyone in the room.`,
      label: 'Delete tab',
      danger: true,
      action: () => {
        const next = tabs.filter((t) => t.id !== id)
        setTabs(next)
        if (id === active.id) setActiveId(next[0].id)
        push(next)
      },
    })
  }

  function commitRename() {
    const name = renameValue.trim()
    if (name && renaming) {
      const next = tabs.map((t) => (t.id === renaming ? { ...t, title: name.slice(0, 32) } : t))
      setTabs(next)
      push(next)
    }
    setRenaming(null)
  }

  function syncScroll() {
    const ta = textareaRef.current
    if (!ta) return
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop
      preRef.current.scrollLeft = ta.scrollLeft
    }
    if (gutterRef.current) gutterRef.current.scrollTop = ta.scrollTop
  }

  async function copyLink() {
    await navigator.clipboard.writeText(shareUrl(pin))
    setCopied(true)
    onToast('Room link copied')
    window.setTimeout(() => setCopied(false), 1500)
  }

  async function copyAll() {
    await navigator.clipboard.writeText(content)
    onToast('Text copied')
  }

  function paste() {
    setConfirm({
      title: 'Paste from clipboard?',
      message: 'Clipboard content will be appended to the current document and shared in real time.',
      label: 'Paste',
      action: () => {
        void navigator.clipboard.readText().then((text) => changeContent(content + text)).catch(() => onToast('Clipboard permission denied'))
      },
    })
  }

  async function updateNotes() {
    if (!user) return onOpenModal('login')
    const title = active.title !== 'Untitled' ? active.title : `Room ${pin}`
    void setSavedFlag(pin, true)
    void saveProjectRef(user.email || '', pin, title)
    if (forkSource) {
      try {
        await updateSharedSnapshot(forkSource, title, user.displayName, active.content || '', mode, user.uid)
        onToast('Shared note updated')
      } catch {
        onToast('Saved to your account only')
      }
    } else {
      onToast('Notes updated in your account')
    }
  }

  function startSplitResize() {
    const move = (ev: MouseEvent) => {
      const box = splitRef.current
      if (!box) return
      const rect = box.getBoundingClientRect()
      setSplitRatio(Math.min(80, Math.max(20, ((ev.clientX - rect.left) / rect.width) * 100)))
    }
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  function startConsoleResize(startY: number) {
    const move = (ev: MouseEvent) => setConsoleHeight(Math.min(420, Math.max(90, consoleHeight + (startY - ev.clientY))))
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  function runCode() {
    if (mode !== 'code') return
    setPreviewState(window.innerWidth < 640 ? 'full' : 'split')
    if (window.innerWidth < 640) setSidebar(false)
    const kind = detectCodeKind(content)
    if (kind !== 'js') {
      setPreviewSource(kind === 'css'
        ? `<!doctype html><meta charset="utf-8"><style>body{margin:0;display:grid;place-items:center;min-height:100vh;background:#f6f7fb;font-family:system-ui,sans-serif}.demo{padding:32px;border-radius:16px;background:#fff;box-shadow:0 12px 40px rgba(0,0,0,.1)}${content}</style><div class="demo"><h1>Preview</h1><p>Your CSS is applied to this box.</p><button>Sample button</button></div>`
        : content)
      setRunOutput(null)
      setRunView('preview')
      return
    }
    setRunView(null)
    const token = ++runToken.current
    setRunOutput([])
    const html = `<!doctype html><meta charset="utf-8"><script>(function(){
      var lines=[];
      var fmt=function(x){try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}};
      var push=function(){lines.push(Array.prototype.map.call(arguments,fmt).join(' '))};
      console.log=push; console.info=push; console.warn=function(){lines.push('WARN '+Array.prototype.map.call(arguments,fmt).join(' '))};
      console.error=function(){lines.push('ERROR '+Array.prototype.map.call(arguments,fmt).join(' '))};
      window.onerror=function(m){lines.push('ERROR '+m); done()};
      function done(){parent.postMessage({type:'synctext-run',token:${token},lines:lines},'*')}
      try{(0,eval)(${JSON.stringify(content)})}catch(e){lines.push('ERROR '+((e&&e.message)||e))}
      done();
    })();<\/script>`
    const frame = document.createElement('iframe')
    frame.sandbox.add('allow-scripts')
    frame.style.display = 'none'
    frame.srcdoc = html
    document.body.appendChild(frame)
    window.setTimeout(() => frame.remove(), 2000)
  }

  function downloadTxt() {
    const text = tabsRef.current.map((t) => `# ${t.title}\n${t.content.replace(/<[^>]+>/g, '')}`).join('\n\n')
    const blob = new Blob([text], { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${(active?.title && active.title !== 'Untitled' ? active.title : `room-${pin}`).replace(/[^\w-]/g, '_')}.txt`
    a.click()
    URL.revokeObjectURL(a.href)
    onToast('Downloaded as .txt')
  }

  function save() {
    if (!user) return onOpenModal('login')
    const name = window.prompt('Project name', active?.title && active.title !== 'Untitled' ? active.title : `Room ${pin}`)
    if (name === null) return
    const title = name.trim() || `Room ${pin}`
    setConfirm({
      title: 'Save project',
      message: `Save “${title}” online to your Google account, or download it as a .txt file?`,
      label: 'Save online',
      action: () => {
        void setSavedFlag(pin, true)
        void saveProjectRef(user.email!, pin, title)
        onToast('Saved to your projects')
      },
    })
  }

  function leave() {
    setConfirm({
      title: 'Leave room?',
      message: 'Unsaved rooms are deleted when everyone leaves. Your URL will return to the home screen.',
      label: 'Leave room',
      danger: true,
      action: () => { void leaveRoom(pin, user); onLeave() },
    })
  }

  const fmtBtn = (key: string) => `relative z-10 shrink-0 w-7 h-7 rounded-lg flex items-center justify-center ${activeFormats[key] ? 'bg-brand text-white' : 'opacity-60 hover:opacity-100 bg-black/5 dark:bg-white/5'}`

  const lines = content.split('\n').length
  const html = useMemo(() => (mode === 'code' ? highlight(content, detectCodeKind(content) === 'html' ? 'html' : detectCodeKind(content) === 'css' ? 'css' : 'javascript') : escapeHtml(content) + '\n'), [content, mode])
  const modeLabel = mode === 'text' ? 'Text Mode' : mode === 'code' ? 'Code Mode' : 'Rich Mode'

  // Desktop actions: plain icon + label, one line. Whatever doesn't fit moves
  // into the 3-dot overflow menu. Mobile keeps its original compact toolbar.
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 640)
  const [isNarrow, setIsNarrow] = useState(() => window.innerWidth <= 360)
  const [visibleCount, setVisibleCount] = useState(20)
  const actionsRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)

  const actions: { id: string; label: string; icon: typeof Save; run: () => void; badge?: number }[] = [
    ...(mode === 'code' ? [{ id: 'run', label: 'Run code', icon: Play, run: runCode }] : []),
    { id: 'pin', label: 'Room PIN', icon: Lock, run: () => onOpenModal('pin') },
    { id: 'share', label: 'Share', icon: Share2, run: () => onOpenModal('share') },
    { id: 'qr', label: 'QR', icon: QrCode, run: () => onOpenModal('qr') },
    { id: 'files', label: 'Files', icon: FileText, run: () => onOpenModal('files'), badge: files.length },
    { id: 'save', label: 'Save', icon: Save, run: save },
    { id: 'download', label: 'Download .txt', icon: Download, run: downloadTxt },
    { id: 'projects', label: 'Projects', icon: FolderOpen, run: () => onOpenModal('projects') },
    { id: 'theme', label: dark ? 'Light mode' : 'Dark mode', icon: dark ? Sun : Moon, run: onToggleTheme },
    { id: 'tab', label: 'New tab', icon: Plus, run: addTab },
    { id: 'settings', label: 'Settings', icon: Settings2, run: () => onOpenModal('settings') },
  ]

  useEffect(() => {
    const onResize = () => {
      setIsDesktop(window.innerWidth >= 640)
      setIsNarrow(window.innerWidth <= 360)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (!isDesktop) return
    const measure = () => {
      const box = actionsRef.current
      const probe = measureRef.current
      if (!box || !probe) return
      const available = box.clientWidth - 34
      let used = 0
      let count = 0
      for (const child of Array.from(probe.children)) {
        const w = (child as HTMLElement).getBoundingClientRect().width + 4
        if (used + w > available) break
        used += w
        count++
      }
      setVisibleCount(count)
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (actionsRef.current) ro.observe(actionsRef.current)
    return () => ro.disconnect()
  }, [isDesktop, dark, files.length, mode])

  const overflowActions = actions.slice(visibleCount)

  const toolbar = (
    <div className="shrink-0 flex items-center gap-1 px-2 py-1 sm:py-0 sm:h-12 bg-white dark:bg-[#0a1124] relative z-10">
      <button data-sidebar-toggle onClick={() => setSidebar((s) => !s)} title="Sidebar" className="relative z-10 shrink-0 w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><Menu size={15} /></button>
      {/* Mobile: mode dropdown */}
      <div className="sm:hidden relative">
        <button onClick={() => setShowModeMenu(!showModeMenu)} className="h-8 px-3 rounded-[var(--radius)] bg-brand/10 text-brand text-[9px] font-black uppercase tracking-widest flex items-center gap-2">
          {modeLabel}<ChevronDown size={13} />
        </button>
        {showModeMenu && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setShowModeMenu(false)} />
            <div className="absolute left-0 top-9 z-40 w-36 p-1.5 rounded-[var(--radius)] bg-white dark:bg-[#0d152b] border border-black/10 dark:border-white/10 shadow-xl">
              {([['text','Text Mode',<span className="font-mono">T</span>],['code','Code Mode',<Code2 size={12}/>],['rich','Rich Mode',<Bold size={12}/>]] as const).map(([m,label,icon]) => (
                <button key={m} onClick={() => { changeMode(m); setShowModeMenu(false) }} className={`w-full flex items-center gap-2 px-2 py-2 text-[10px] font-bold rounded-lg ${mode===m?'bg-brand/10 text-brand':'hover:bg-black/5 dark:hover:bg-white/10'}`}>{icon}{label}</button>
              ))}
            </div>
          </>
        )}
      </div>
      {/* Desktop: three mode buttons */}
      <div ref={toolbarRef} className="hidden sm:flex items-center gap-1 min-w-0 overflow-x-auto scrollbar-none">
        <button onClick={() => changeMode('text')} className={`relative z-10 shrink-0 h-7 px-3 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 ${mode === 'text' ? 'bg-brand/10 text-brand' : 'opacity-40 hover:opacity-70'}`}><span className="font-mono">T</span> Text Mode{mode === 'text' && <span className="w-1.5 h-1.5 rounded-full bg-brand" />}</button>
        <button onClick={() => changeMode('code')} className={`relative z-10 shrink-0 h-7 px-3 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 ${mode === 'code' ? 'bg-brand/10 text-brand' : 'opacity-40 hover:opacity-70'}`}><Code2 size={12} /> Code Mode{mode === 'code' && <span className="w-1.5 h-1.5 rounded-full bg-brand" />}</button>
        <button onClick={() => changeMode('rich')} className={`relative z-10 shrink-0 h-7 px-3 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 ${mode === 'rich' ? 'bg-brand/10 text-brand' : 'opacity-40 hover:opacity-70'}`}><Bold size={12} /> Rich Mode{mode === 'rich' && <span className="w-1.5 h-1.5 rounded-full bg-brand" />}</button>
      </div>
      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        <button onClick={undo} title="Undo" className="h-8 px-1.5 rounded-lg hover:opacity-100 opacity-70 flex items-center gap-1.5"><Undo2 size={14} className="sm:w-[13px]" /><span className="hidden sm:inline text-[9px] font-black uppercase tracking-widest">Undo</span></button>
        <button onClick={redo} title="Redo" className="h-8 px-1.5 rounded-lg hover:opacity-100 opacity-70 flex items-center gap-1.5"><Redo2 size={14} className="sm:w-[13px]" /><span className="hidden sm:inline text-[9px] font-black uppercase tracking-widest">Redo</span></button>
      </div>
      <div ref={actionsRef} className="hidden sm:flex flex-1 min-w-0 items-center justify-end gap-1 overflow-hidden">
        {actions.slice(0, visibleCount).map((a) => (
          <button key={a.id} onClick={a.run} title={a.label} className={`relative shrink-0 h-8 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest whitespace-nowrap ${a.id === 'run' ? 'px-2.5 rounded-lg bg-brand text-white' : 'px-1.5 opacity-70 hover:opacity-100'}`}>
            <a.icon size={13} /><span>{a.label}</span>
            {a.badge ? <span className="min-w-3.5 h-3.5 px-0.5 rounded-full bg-brand text-white text-[8px] flex items-center justify-center">{a.badge}</span> : null}
          </button>
        ))}
      </div>
      <div ref={measureRef} aria-hidden className="pointer-events-none invisible absolute flex gap-1 whitespace-nowrap -z-50">
        {actions.map((a) => (
          <span key={a.id} className={`h-8 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest ${a.id === 'run' ? 'px-2.5 rounded-lg bg-brand text-white' : 'px-1.5'}`}><a.icon size={13} /><span>{a.label}</span></span>
        ))}
      </div>
      <div className="flex items-center gap-1 ml-auto pl-2 shrink-0">
        <div className="flex items-center gap-1 px-1.5 text-[9px] font-black uppercase tracking-widest opacity-50 whitespace-nowrap"><UserRound size={12} />{members.length}</div>
        <div className="relative shrink-0">
        {showToolbarMenu && <div className="fixed inset-0 z-30" onClick={() => setShowToolbarMenu(false)} />}
        <button onClick={() => setShowToolbarMenu(!showToolbarMenu)} title="More actions" className={`relative z-40 shrink-0 w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center ${isDesktop && overflowActions.length === 0 ? 'hidden' : ''}`}><MoreVertical size={15} /></button>
        {showToolbarMenu && (
          <div className="absolute right-0 top-9 z-40 w-44 p-1.5 rounded-xl bg-white dark:bg-[#0d152b] border border-black/10 dark:border-white/10 shadow-xl">
            {(isDesktop ? overflowActions : actions).map((a) => (
              <button key={a.id} onClick={() => { a.run(); setShowToolbarMenu(false) }} className={`w-full flex items-center gap-2 px-2 py-1.5 text-[10px] font-bold rounded-lg ${a.id === 'run' ? 'bg-brand text-white' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}><a.icon size={12} /><span>{a.label}</span>{a.badge ? <span className="ml-auto min-w-4 h-4 px-0.5 rounded-full bg-brand text-white text-[8px] flex items-center justify-center">{a.badge}</span> : null}</button>
            ))}
          </div>
        )}
        </div>
      </div>
    </div>
  )

  // A publicly shared note stays read-only for everyone except its owner,
  // so entering the room code cannot be used to edit somebody else's note.
  const publicReadOnly = room?.meta?.shared === true && !(user?.email && room?.meta?.createdBy === emailKey(user.email))
  if (publicReadOnly) {
    return (
      <div className="h-full flex flex-col bg-surface">
        <header className="h-14 shrink-0 flex items-center gap-2 px-4 border-b border-black/5 dark:border-white/10">
          <button onClick={() => { void leaveRoom(pin, user); onLeave() }} className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><ArrowLeft size={16} /></button>
          <span className="font-black tracking-tighter" style={{ fontFamily: "'Outfit', sans-serif" }}>SYNCTEXT<span className="text-brand">.</span></span>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
          <Lock size={34} className="text-brand mb-4" />
          <h2 className="text-lg font-black">Read-only shared note</h2>
          <p className="text-xs opacity-50 mt-2 max-w-xs">This note is public. Only the owner can edit it.</p>
          <a href={sharedNoteUrl(pin)} className="mt-5 h-10 px-6 rounded-full bg-brand text-white text-[9px] font-black uppercase tracking-widest flex items-center">Open read-only view</a>
        </div>
      </div>
    )
  }

  if (gate) {
    return (
      <div className="h-full flex flex-col bg-surface">
        <header className="h-14 shrink-0 flex items-center gap-2 px-4 border-b border-black/5 dark:border-white/10">
          <button onClick={() => { void leaveRoom(pin, user); onLeave() }} className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><ArrowLeft size={16} /></button>
          <span className="font-mono text-sm font-bold tracking-[0.2em]">{pin}</span>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
          <Lock size={34} className="text-brand mb-4" />
          <h2 className="text-lg font-black">Private room</h2>
          <p className="text-xs opacity-50 mt-2 max-w-xs">Enter the access PIN to view and join room {pin}.</p>
        </div>
        <PinGateModal pin={pin} onUnlocked={() => setGate(false)} onExit={() => { void leaveRoom(pin, user); onLeave() }} onToast={onToast} />
      </div>
    )
  }

  return (
    <div className={`h-full flex flex-col relative ${sidebar ? 'sidebar-open' : ''}`}>
      <header className="min-h-14 shrink-0 flex flex-col gap-1 px-2 sm:px-5 py-1 border-b border-black/5 dark:border-white/10 bg-white dark:bg-[#0a1124] z-20">
        {/* Top area: back · name · code · flexible space · profile */}
        <div className="w-full flex items-center gap-2 min-w-0">
          <button onClick={leave} className="relative z-10 w-8 h-8 shrink-0 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center" title="Close room"><X size={16} /></button>
          <span className="text-base font-black tracking-tighter shrink-0">SYNCTEXT<span className="text-brand">.</span></span>
          <span className="font-mono text-[10px] tracking-widest opacity-50 shrink-0 sm:hidden">{pin}</span>
          <div className="hidden sm:block min-w-0">
            <div className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40">Room Pin</div>
            <div className="font-mono text-sm font-bold tracking-[0.2em] leading-none truncate">{pin}</div>
          </div>
          <div className="flex-1" />
          {!isNarrow && (
            <div className="sm:hidden flex items-center gap-1.5 z-10">
              <button onClick={addTab} className="w-9 flex flex-col items-center gap-0.5 opacity-70"><Plus size={16} /><span className="text-[8px] font-black uppercase tracking-wider">Tab</span></button>
              <button onClick={() => void copyAll()} className="w-9 flex flex-col items-center gap-0.5 opacity-70"><Copy size={16} /><span className="text-[8px] font-black uppercase tracking-wider">Copy</span></button>
              <button onClick={paste} className="w-9 flex flex-col items-center gap-0.5 opacity-70"><ClipboardPaste size={16} /><span className="text-[8px] font-black uppercase tracking-wider">Paste</span></button>
            </div>
          )}
          {isNarrow && (
            <div className="sm:hidden relative z-50">
              {showTopMenu && <div className="fixed inset-0 z-40" onClick={() => setShowTopMenu(false)} />}
              <button onClick={() => setShowTopMenu(!showTopMenu)} title="Tab, copy and paste" className="relative z-50 w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center opacity-70"><MoreVertical size={16} /></button>
              {showTopMenu && (
                <div className="absolute right-0 top-9 z-50 w-36 p-1.5 rounded-[var(--radius)] bg-white dark:bg-[#0d152b] border border-black/10 dark:border-white/10 shadow-xl">
                  <button onClick={() => { addTab(); setShowTopMenu(false) }} className="w-full flex items-center gap-2 px-2 py-2 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><Plus size={13} /> New tab</button>
                  <button onClick={() => { void copyAll(); setShowTopMenu(false) }} className="w-full flex items-center gap-2 px-2 py-2 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><Copy size={13} /> Copy all</button>
                  <button onClick={() => { paste(); setShowTopMenu(false) }} className="w-full flex items-center gap-2 px-2 py-2 text-[10px] font-bold rounded-lg hover:bg-black/5 dark:hover:bg-white/10"><ClipboardPaste size={13} /> Paste</button>
                </div>
              )}
            </div>
          )}
          {user?.photoURL ? (
            <button onClick={() => onOpenModal('profile')} className="sm:hidden shrink-0 w-8 h-8 rounded-full overflow-hidden z-10"><img src={user.photoURL} alt="" className="w-full h-full object-cover" /></button>
          ) : (
            <button onClick={() => onOpenModal(user ? 'profile' : 'login')} className="sm:hidden shrink-0 w-8 h-8 rounded-full bg-brand text-white flex items-center justify-center z-10 text-[10px] font-black">{displayName.charAt(0).toUpperCase()}</button>
          )}
          {runView === 'preview' && previewState === 'hidden' && (
            <button onClick={() => setPreviewState('split')} className="hidden sm:flex shrink-0 h-8 px-2 rounded-[var(--radius)] bg-brand text-white text-[9px] font-black uppercase tracking-widest items-center whitespace-nowrap z-10">Show preview</button>
          )}
          <button onClick={() => onOpenModal(user ? 'profile' : 'login')} title="Account" className="hidden sm:flex shrink-0 h-8 px-2 rounded-[var(--radius)] bg-black/5 dark:bg-white/5 text-[9px] font-black uppercase tracking-widest items-center gap-1.5 whitespace-nowrap z-10">
            {user?.photoURL ? <img src={user.photoURL} alt="" className="w-5 h-5 rounded-full object-cover" /> : <UserRound size={13} />}<span>Account</span>
          </button>
        </div>

        {toolbar}
      </header>

      {mode === 'rich' && (
        <div className="shrink-0 flex items-center gap-1 px-3 sm:px-5 py-1.5 overflow-x-auto scrollbar-none border-b border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] z-10">
          <button onClick={() => richCommand('bold')} title="Bold" className={fmtBtn('bold')}><Bold size={13} /></button>
          <button onClick={() => richCommand('italic')} title="Italic" className={fmtBtn('italic')}><Italic size={13} /></button>
          <button onClick={() => richCommand('underline')} title="Underline" className={fmtBtn('underline')}><Underline size={13} /></button>
          <button onClick={() => richCommand('strikeThrough')} title="Strikethrough" className={fmtBtn('strikeThrough')}><span className="line-through font-black text-xs">S</span></button>
          <span className="w-px h-5 bg-black/10 dark:bg-white/10 mx-1 shrink-0" />
          <button onClick={() => richCommand('insertUnorderedList')} title="Bullet list" className={fmtBtn('insertUnorderedList')}><List size={13} /></button>
          <button onClick={() => { const url = window.prompt('Link URL'); if (url) richCommand('createLink', url) }} title="Insert link" className="shrink-0 w-8 h-8 rounded-lg opacity-60 hover:opacity-100 flex items-center justify-center"><Link2 size={13} /></button>
          <button onClick={() => clearFormatting()} title="Clear formatting" className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center opacity-70 hover:opacity-100 bg-black/5 dark:bg-white/5"><Eraser size={13} /></button>
        </div>
      )}

      {typing.length > 0 && (
        <div className="shrink-0 flex items-center gap-2 px-3 sm:px-5 py-1.5 border-b border-brand/10 bg-brand/5 text-[9px] font-black uppercase tracking-widest text-brand z-10 overflow-x-auto">
          <span className="shrink-0 opacity-60">Typing now</span>
          {typing.map((name) => (
            <span key={name} className="shrink-0 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-brand/10">
              <span className="w-1.5 h-1.5 rounded-full bg-brand" />{name}
            </span>
          ))}
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {sidebar && (
          <>
            <div className="fixed inset-0 z-10 bg-black/40 sm:hidden" onClick={() => setSidebar(false)} />
            <aside className="w-56 sm:w-56 shrink-0 fixed sm:relative inset-y-0 left-0 sm:inset-auto z-20 sm:z-0 border-r border-black/5 dark:border-white/10 bg-white dark:bg-[#0a1124] flex flex-col overflow-hidden">
              <Reveal className="p-3 border-b border-black/5 dark:border-white/10">
                <div className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mb-2">Tabs</div>
                <div className="space-y-1">
                  {tabs.map((t) => (
                    <div key={t.id} className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${t.id === active.id ? 'bg-brand/10 text-brand' : 'opacity-60 hover:opacity-100'}`} onClick={() => selectTabSafe(t)}>
                      <FileText size={12} className="shrink-0" />
                      {renaming === t.id ? (
                        <input autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)} onBlur={commitRename} onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenaming(null) }} className="flex-1 min-w-0 bg-transparent outline-none border-b border-brand" onClick={(e) => e.stopPropagation()} />
                      ) : (
                        <span className="flex-1 truncate">{t.title}</span>
                      )}
                      <button onClick={(e) => { e.stopPropagation(); setRenaming(t.id); setRenameValue(t.title) }} className="opacity-0 group-hover:opacity-60" title="Rename tab"><Pencil size={11} /></button>
                      {tabs.length > 1 && <button onClick={(e) => { e.stopPropagation(); closeTab(t.id) }} className="opacity-0 group-hover:opacity-60" title="Delete tab"><X size={11} /></button>}
                    </div>
                  ))}
                </div>
              </Reveal>

              {settings.showMembers && (
                <Reveal delay={0.05} className="p-3 border-b border-black/5 dark:border-white/10">
                  <div className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mb-2">In this room · {members.length}</div>
                  <div className="space-y-1.5">
                    {members.map((m) => (
                      <div key={m.uid} className="flex items-center gap-2 text-[11px] font-bold">
                        <span className="w-2 h-2 rounded-full bg-brand shrink-0" />
                        <span className="truncate">{m.name}</span>
                        <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      </div>
                    ))}
                  </div>
                </Reveal>
              )}

              <Reveal delay={0.1} className="p-3 flex-1 overflow-auto">
                <div className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mb-2">Files · {files.length}</div>
                <div className="space-y-1">
                  {files.map((f) => (
                    <div key={f.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] font-bold opacity-60 hover:opacity-100">
                      <FileText size={12} className="shrink-0" />
                      <button onClick={() => setViewFile(f)} className="flex-1 min-w-0 text-left">
                        <span className="block truncate">{f.name}</span>
                        <span className="block truncate text-[9px] opacity-40">{f.uploadedBy}</span>
                      </button>
                      <a href={f.url} download={f.name} title="Download"><Download size={11} /></a>
                    </div>
                  ))}
                </div>
              </Reveal>
            </aside>
          </>
        )}

        <div ref={splitRef} className="flex-1 min-w-0 flex relative bg-white dark:bg-[#0a1124]">
          <div className="relative min-w-0" style={{ display: runView === 'preview' && previewState === 'full' ? 'none' : undefined, width: runView === 'preview' && previewState === 'split' ? `${splitRatio}%` : '100%' }}>
          {settings.showGutter && mode !== 'rich' && (
            <div ref={gutterRef} className="editor-gutter absolute left-0 top-0 bottom-0 w-9 sm:w-12 overflow-hidden pt-6 pb-6 text-right pr-2 sm:pr-3 font-mono text-[13px] leading-6 select-none bg-black/[0.02] dark:bg-white/[0.02] text-black/40 dark:text-white/40 z-20 pointer-events-none">
              {Array.from({ length: lines }, (_, i) => <div key={i}>{i + 1}</div>)}
            </div>
          )}
          {mode === 'code' && (
            <pre ref={preRef} aria-hidden className={`editor-font absolute inset-0 pt-6 pb-6 pr-4 sm:pr-6 overflow-hidden pointer-events-none m-0 ${settings.showGutter ? 'pl-11 sm:pl-14' : 'pl-4 sm:pl-6'}`} dangerouslySetInnerHTML={{ __html: html }} />
          )}
          {mode === 'rich' ? (
            <div
              ref={richRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              data-placeholder="Paste formatted text or start typing…"
              onInput={() => { handleRichInput(); updateFormats() }}
              onPaste={handleRichPaste}
              onKeyUp={() => { signalTyping(); updateFormats() }}
              onMouseUp={updateFormats}
              className="rich-editor absolute inset-0 w-full h-full overflow-auto editor-scroll z-2 px-5 sm:px-8 py-6 outline-none"
            />
          ) : (
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => changeContent(e.target.value)}
              onPaste={handleTextPaste}
              onScroll={syncScroll}
              spellCheck={false}
              placeholder={mode === 'code' ? '// Start coding...' : 'Start typing...'}
              className={`editor-font absolute inset-0 pt-6 pb-6 pr-4 sm:pr-6 w-full h-full resize-none outline-none border-0 overflow-auto editor-scroll z-2 ${settings.showGutter ? 'pl-11 sm:pl-14' : 'pl-4 sm:pl-6'} ${mode === 'code' ? 'bg-transparent text-transparent caret-white' : 'bg-white dark:bg-[#0a1124] text-[#0a1124] dark:text-white'}`}
            />
          )}
          {typing.length > 0 && (
            <div className="absolute top-2 right-3 z-10 px-2 py-1 rounded-full bg-brand/10 text-brand text-[9px] font-black uppercase tracking-widest pointer-events-none">
              {typing.join(', ')} typing…
            </div>
          )}
          {!room && <div className="absolute bottom-3 right-4 text-[9px] font-black uppercase tracking-widest opacity-30 z-3">Connecting…</div>}
          </div>
          {runView === 'preview' && previewState === 'min' && (
            <button onClick={() => setPreviewState('split')} className="w-8 shrink-0 flex items-center justify-center bg-brand/10 text-brand text-[9px] font-black" title="Restore preview">P</button>
          )}
          {runView === 'preview' && (previewState === 'split' || previewState === 'full') && (
            <>
              {previewState === 'split' && <div onMouseDown={(e) => { e.preventDefault(); startSplitResize() }} title="Drag to resize" className="w-1.5 shrink-0 cursor-col-resize bg-brand/20 hover:bg-brand" />}
              <div className="relative flex-1 min-w-0 flex flex-col bg-black/5 dark:bg-black/20">
                <div className="flex items-center gap-1 px-2 py-1 border-b border-black/10 dark:border-white/10 text-[9px] font-black uppercase tracking-widest shrink-0">
                  <span className="text-brand">Preview</span>
                  <div className="ml-auto flex items-center gap-1">
                    {([['pc', Monitor, 'PC'], ['tablet', Tablet, 'Tablet'], ['mobile', Smartphone, 'Mobile']] as const).map(([id, Icon, label]) => (
                      <button key={id} onClick={() => setPreviewDevice(id)} title={label} className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md ${previewDevice === id ? 'bg-brand text-white' : 'hover:bg-black/10 dark:hover:bg-white/10'}`}><Icon size={12} /><span className="hidden sm:inline">{label}</span></button>
                    ))}
                    <button onClick={() => { if (previewState === 'full') setPreviewState('split'); else { setPreviewState('full'); setSidebar(false) } }} className="px-1.5 py-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10">{previewState === 'full' ? 'Exit' : 'Full'}</button>
                    <button onClick={() => setPreviewState('min')} className="px-1.5 py-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10">Min</button>
                    <button onClick={() => setPreviewState('hidden')} className="px-1.5 py-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10">Hide</button>
                    <button onClick={() => setRunView(null)} title="Close preview" className="flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10"><X size={12} /><span className="hidden sm:inline">Close</span></button>
                  </div>
                </div>
                <div className={`flex-1 min-h-0 overflow-auto p-2 flex justify-center ${previewDevice !== 'pc' ? 'bg-black/10 dark:bg-black/40' : ''}`}>
                  <div className={previewDevice === 'mobile' ? 'w-[375px] max-w-full h-full bg-white rounded-lg overflow-hidden border-4 border-black/30' : previewDevice === 'tablet' ? 'w-[768px] max-w-full h-full bg-white rounded-lg overflow-hidden border-4 border-black/20' : 'w-full h-full bg-white'}>
                    <iframe srcDoc={previewSource} sandbox="allow-scripts" title="HTML preview" className="w-full h-full border-0 bg-white" />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {runOutput && (
        <div className="shrink-0 overflow-auto border-t border-black/5 dark:border-white/10 bg-white dark:bg-[#0a1124] z-10" style={{ height: consoleHeight }}>
          <div onMouseDown={(e) => { e.preventDefault(); startConsoleResize(e.clientY) }} title="Drag to resize output" className="h-1.5 cursor-row-resize bg-brand/20 hover:bg-brand" />
          <div className="flex items-center gap-2 px-3 sm:px-4 py-1.5 text-[9px] font-black uppercase tracking-[0.16em] text-brand">
            <span>Output · console</span>
            <button onClick={() => setRunOutput(null)} title="Close output" className="ml-auto opacity-50 hover:opacity-100"><X size={13} /></button>
          </div>
          <div className="px-3 sm:px-4 pb-3 font-mono text-[11px] leading-6">
            {runOutput.length === 0 ? (
              <span className="opacity-40">(no output)</span>
            ) : runOutput.map((line, i) => (
              <div key={i} className={line.startsWith('ERROR') ? 'text-red-400' : line.startsWith('WARN') ? 'text-amber-400' : ''}>
                <span className="text-brand mr-2">&gt;</span>{line}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="h-7 shrink-0 flex items-center justify-between gap-3 px-3 sm:px-4 border-t border-black/5 dark:border-white/10 text-[9px] font-bold uppercase tracking-widest opacity-40 bg-white dark:bg-[#0a1124] z-10">
        <span className="truncate">Room {pin} · {active.title || 'Untitled'}</span>
        <span className="truncate text-brand">{typing.length ? `${typing.join(', ')} typing…` : mode === 'rich' ? 'Rich text' : `${content.length} chars · ${lines} lines`}</span>
      </div>

      {forkSource && (
        <button onClick={updateNotes} className="fixed bottom-20 right-5 z-30 h-12 px-5 rounded-2xl bg-brand text-white shadow-lg flex items-center gap-2 text-[10px] font-black uppercase tracking-widest">
          <RefreshCw size={16} /> Update Notes
        </button>
      )}
      {viewFile && <FileViewModal file={viewFile} onClose={() => setViewFile(null)} />}
      {confirm && <ConfirmModal title={confirm.title} message={confirm.message} confirmLabel={confirm.label} danger={confirm.danger} onConfirm={confirm.action} onClose={() => setConfirm(null)} />}
    </div>
  )

  function selectTabSafe(tab: Tab) {
    if (renaming) commitRename()
    setActiveId(tab.id)
  }
}
