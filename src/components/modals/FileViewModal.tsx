import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import type { RoomFile } from '../../types'
import Modal from './Modal'

export default function FileViewModal({ file, onClose }: { file: RoomFile; onClose: () => void }) {
  const [text, setText] = useState('')
  const mime = file.mime || 'application/octet-stream'

  useEffect(() => {
    if (mime.startsWith('text/') || /json|javascript|xml|csv|markdown/i.test(mime)) {
      fetch(file.url).then((r) => r.text()).then(setText).catch(() => setText('Could not read this file.'))
    }
  }, [file.url, mime])

  let body
  if (mime.startsWith('image/')) {
    body = <img src={file.url} alt={file.name} className="max-w-full max-h-[60vh] mx-auto rounded-xl object-contain" />
  } else if (mime.startsWith('audio/')) {
    body = <audio controls src={file.url} className="w-full" />
  } else if (mime.startsWith('video/')) {
    body = <video controls src={file.url} className="w-full max-h-[60vh] rounded-xl" />
  } else if (mime === 'application/pdf') {
    body = <iframe src={file.url} title={file.name} className="w-full h-[60vh] rounded-xl" />
  } else if (mime.startsWith('text/') || /json|javascript|xml|csv|markdown/i.test(mime)) {
    body = <pre className="whitespace-pre-wrap font-mono text-[11px] leading-5 max-h-[60vh] overflow-auto p-3 rounded-xl bg-black/5 dark:bg-white/5">{text || 'Loading…'}</pre>
  } else {
    body = (
      <div className="text-center py-10">
        <p className="text-xs opacity-60 mb-4">No inline preview for this file type.</p>
        <a href={file.url} download={file.name} className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-brand text-white text-[9px] font-black uppercase tracking-widest"><Download size={13} /> Download</a>
      </div>
    )
  }

  return (
    <Modal title={file.name} onClose={onClose} wide>
      {body}
      <a href={file.url} download={file.name} className="mt-4 inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-brand"><Download size={12} /> Download original</a>
    </Modal>
  )
}
