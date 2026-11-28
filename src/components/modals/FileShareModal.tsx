import { useEffect, useRef, useState } from 'react'
import { Download, Eye, FileText, Trash2, Upload } from 'lucide-react'
import { addRoomFile, deleteRoomFile, readFileAsDataUrl } from '../../lib/files'
import type { AppUser, RoomFile } from '../../types'
import { watchRoom } from '../../lib/rooms'
import Modal from './Modal'
import FileViewModal from './FileViewModal'

interface Props {
  pin: string
  user: AppUser | null
  onClose: () => void
  requireLogin: () => boolean
  onToast: (m: string) => void
}

export default function FileShareModal({ pin, user, onClose, requireLogin, onToast }: Props) {
  const [files, setFiles] = useState<RoomFile[]>([])
  const [viewFile, setViewFile] = useState<RoomFile | null>(null)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => watchRoom(pin, (room) => setFiles(room.files)), [pin])

  async function handleFiles(list: FileList | null) {
    if (!list?.length) return
    if (!requireLogin()) return
    const slots = 10 - files.length
    if (slots <= 0) return onToast('Maximum 10 files per room')
    const picked = Array.from(list).slice(0, slots)
    setBusy(true)
    try {
      for (const file of picked) {
        const dataUrl = await readFileAsDataUrl(file)
        await addRoomFile(pin, file, user!.displayName, dataUrl)
      }
      onToast(picked.length < list.length
        ? `${picked.length} file(s) shared · max 10 per room`
        : `${picked.length} file(s) shared`)
    } catch (e) {
      onToast(`Upload failed: ${(e as Error).message}`)
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <>
    <Modal title={`Room Files · ${files.length}/10`} onClose={onClose} wide>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void handleFiles(e.dataTransfer.files) }}
        className="border-2 border-dashed border-black/10 dark:border-white/10 rounded-2xl p-8 text-center cursor-pointer hover:border-brand/50 transition mb-5"
      >
        <Upload className="mx-auto mb-3 opacity-40" size={24} />
        <div className="text-xs font-black uppercase tracking-widest">{busy ? 'Uploading…' : 'Drop files here or click to share'}</div>
        <div className="text-[10px] opacity-40 mt-1">Sign in required · max 10 files · no size limit</div>
        <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => void handleFiles(e.target.files)} />
      </div>

      {files.length === 0 ? (
        <p className="text-xs opacity-40 text-center py-4">No files shared yet.</p>
      ) : (
        <div className="space-y-2">
          {files.map((f) => (
            <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-black/[0.03] dark:bg-white/5">
              <FileText size={16} className="text-brand shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black truncate">{f.name}</div>
                <div className="text-[10px] opacity-40">{(f.size / 1024).toFixed(1)} KB · {new Date(f.uploadedAt).toLocaleDateString()}</div>
              </div>
              <button onClick={() => setViewFile(f)} title="View online" className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><Eye size={13} /></button>
              <a href={f.url} download={f.name} title="Download" className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"><Download size={13} /></a>
              <button onClick={() => deleteRoomFile(pin, f.id)} className="w-8 h-8 rounded-full hover:bg-red-500/10 text-red-500 flex items-center justify-center"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      )}
    </Modal>
    {viewFile && <FileViewModal file={viewFile} onClose={() => setViewFile(null)} />}
    </>
  )
}
