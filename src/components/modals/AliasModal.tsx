import { useState } from 'react'
import { Shuffle, UserRound } from 'lucide-react'
import { setAlias } from '../../lib/settings'
import Modal from './Modal'

const ADJECTIVES = ['Mint', 'Swift', 'Bright', 'Calm', 'Clever', 'Cosmic', 'Fuzzy', 'Happy', 'Neon', 'Quiet', 'Rapid', 'Sunny', 'Wild', 'Lucky', 'Silver', 'Bold']
const NOUNS = ['Fox', 'Otter', 'Falcon', 'Panda', 'Koala', 'Tiger', 'Heron', 'Lynx', 'Badger', 'Comet', 'Sparrow', 'Dragon', 'Whale', 'Rabbit', 'Owl', 'Wolf']

function randomName() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)]
  const num = Math.floor(10 + Math.random() * 90)
  return `${adj} ${noun} ${num}`.slice(0, 24)
}

export default function AliasModal({ onDone }: { onDone: (name: string) => void }) {
  const [name, setName] = useState(randomName)

  function submit() {
    const clean = name.trim().slice(0, 24)
    if (!clean) return
    setAlias(clean)
    onDone(clean)
  }

  return (
    <Modal title="Your display name" onClose={() => {}}>
      <div className="text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-brand/10 flex items-center justify-center text-brand mb-4"><UserRound size={24} /></div>
        <h3 className="text-lg font-black tracking-tight">Join as…</h3>
        <p className="text-xs opacity-50 mt-2 mb-5">You're browsing anonymously. Choose a name or alias so people in your room know who's typing.</p>
        <div className="flex gap-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            maxLength={24}
            placeholder="e.g. Prince, Guest42…"
            className="flex-1 min-w-0 h-12 rounded-xl bg-black/[0.03] dark:bg-white/5 border border-black/10 dark:border-white/10 px-4 text-sm outline-none focus:border-brand"
          />
          <button onClick={() => setName(randomName())} title="Random name" className="shrink-0 h-12 px-3 rounded-xl bg-brand/10 text-brand flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest">
            <Shuffle size={14} /><span className="hidden sm:inline">Random</span>
          </button>
        </div>
        <button onClick={submit} disabled={!name.trim()} className="mt-4 w-full h-11 rounded-xl bg-brand text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-40">Continue</button>
      </div>
    </Modal>
  )
}
