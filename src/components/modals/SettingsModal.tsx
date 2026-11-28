import { useState } from 'react'
import type { Settings, ThemeName } from '../../lib/settings'
import Modal from './Modal'

const THEMES: { id: ThemeName; label: string; swatch: string }[] = [
  { id: 'mint', label: 'Default', swatch: '#10b981' },
  { id: 'blush', label: 'Blush', swatch: '#ec4899' },
  { id: 'peach', label: 'Peach', swatch: '#fb923c' },
  { id: 'lemon', label: 'Lemon', swatch: '#eab308' },
  { id: 'sage', label: 'Sage', swatch: '#65a30d' },
  { id: 'sky', label: 'Sky', swatch: '#0ea5e9' },
  { id: 'aqua', label: 'Aqua', swatch: '#06b6d4' },
  { id: 'periwinkle', label: 'Periwinkle', swatch: '#6366f1' },
  { id: 'lavender', label: 'Lavender', swatch: '#8b5cf6' },
  { id: 'cocoa', label: 'Cocoa', swatch: '#b45309' },
  { id: 'mono', label: 'Mono', swatch: '#a3a3a3' },
  { id: 'terminal', label: 'Terminal', swatch: '#22c55e' },
  { id: 'code', label: 'Blue', swatch: '#61afef' },
]

interface Props {
  settings: Settings
  onChange: (next: Settings) => void
  onClose: () => void
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)} className="w-full flex items-center justify-between py-2.5 text-[11px] font-bold">
      <span>{label}</span>
      <span className={`w-9 h-5 rounded-full p-0.5 transition-colors ${checked ? 'bg-brand' : 'bg-black/15 dark:bg-white/15'}`}>
        <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  )
}

export default function SettingsModal({ settings, onChange, onClose }: Props) {
  const [tab, setTab] = useState<'appearance' | 'layout'>('appearance')
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch })

  return (
    <Modal title="Settings" onClose={onClose} wide>
      <div className="flex gap-2 mb-5">
        {(['appearance', 'layout'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`h-8 px-4 rounded-[var(--radius)] text-[9px] font-black uppercase tracking-widest ${tab === t ? 'bg-brand text-white' : 'bg-black/5 dark:bg-white/5 opacity-60'}`}>{t}</button>
        ))}
      </div>

      {tab === 'appearance' ? (
        <>
          <div className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mb-2">Theme · {THEMES.length} pastel presets</div>
          <div className="grid grid-cols-3 gap-2 mb-5">
            {THEMES.map((t) => (
              <button key={t.id} onClick={() => set({ theme: t.id })} className={`p-2 rounded-xl border text-[9px] font-black uppercase tracking-widest flex flex-col items-center gap-2 ${settings.theme === t.id ? 'border-brand text-brand' : 'border-black/10 dark:border-white/10 opacity-60'}`}>
                <span className="w-full h-8 rounded-lg border border-black/10" style={{ background: t.swatch }} />
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mb-2">
            <span>Corner radius · buttons + popups</span><span>{settings.radius}px</span>
          </div>
          <input type="range" min="0" max="32" value={settings.radius} onChange={(e) => set({ radius: Number(e.target.value) })} className="w-full accent-brand" />
          <Toggle label="Reveal animations on scroll" checked={settings.revealAnimations} onChange={(v) => set({ revealAnimations: v })} />
        </>
      ) : (
        <>
          <Toggle label="Show line numbers" checked={settings.showGutter} onChange={(v) => set({ showGutter: v })} />
          <Toggle label="Show members list" checked={settings.showMembers} onChange={(v) => set({ showMembers: v })} />
          <div className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mt-4 mb-2">Toolbar position</div>
          <div className="flex gap-2">
            {(['top', 'bottom'] as const).map((p) => (
              <button key={p} onClick={() => set({ toolbarPosition: p })} className={`h-9 flex-1 rounded-xl text-[9px] font-black uppercase tracking-widest ${settings.toolbarPosition === p ? 'bg-brand/10 text-brand' : 'bg-black/5 dark:bg-white/5 opacity-60'}`}>{p}</button>
            ))}
          </div>
        </>
      )}
    </Modal>
  )
}
