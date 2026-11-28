import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}

export default function Modal({ title, onClose, children, wide }: Props) {
  return (
    <div className="fixed inset-0 z-[300] flex items-start sm:items-center justify-center p-4 sm:p-6 bg-black/40 dark:bg-black/80 backdrop-blur-md animate-fadeIn overflow-y-auto" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`w-full ${wide ? 'max-w-xl' : 'max-w-md'} max-h-[calc(100dvh-2rem)] sm:max-h-[88vh] flex flex-col my-auto rounded-[var(--radius)] bg-white dark:bg-[#0d152b] border border-black/5 dark:border-white/10 shadow-2xl animate-popIn`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/5 dark:border-white/10 shrink-0">
          <h2 className="text-[10px] font-black uppercase tracking-[0.2em]">{title}</h2>
          <button onClick={onClose} className="w-7 h-7 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><X size={14} /></button>
        </div>
        <div className="px-5 py-6 sm:p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  )
}
