import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { shareUrl } from '../../lib/share'
import Modal from './Modal'

export default function QrModal({ pin, onClose }: { pin: string | null; onClose: () => void }) {
  const [url, setUrl] = useState<string>('')
  const target = pin ? shareUrl(pin) : `${location.origin}/`

  useEffect(() => {
    QRCode.toDataURL(target, { width: 320, margin: 2, color: { dark: '#0a1124', light: '#ffffff' } })
      .then(setUrl)
      .catch(() => setUrl(''))
  }, [target])

  return (
    <Modal title="Room QR" onClose={onClose}>
      <div className="text-center">
        {url ? <img src={url} alt="Room QR code" className="mx-auto w-56 h-56 rounded-xl" /> : <div className="w-56 h-56 mx-auto rounded-xl bg-black/5 animate-pulse" />}
        <p className="text-[10px] font-bold uppercase tracking-widest opacity-40 mt-4 break-all">{target}</p>
        <p className="text-[10px] opacity-40 mt-2">Anyone with this code can join the room.</p>
      </div>
    </Modal>
  )
}
