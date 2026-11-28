import Modal from './Modal'

interface Props {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}

export default function ConfirmModal({ title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose }: Props) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-xs leading-relaxed opacity-70 mb-6">{message}</p>
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 h-11 rounded-xl bg-black/5 dark:bg-white/5 text-[10px] font-black uppercase tracking-widest hover:opacity-70">Cancel</button>
        <button onClick={() => { onConfirm(); onClose() }} className={`flex-[2] h-11 rounded-xl text-white text-[10px] font-black uppercase tracking-widest hover:opacity-90 ${danger ? 'bg-red-500' : 'bg-brand'}`}>{confirmLabel}</button>
      </div>
    </Modal>
  )
}
