import { useEffect, useRef, useState } from 'react'
import { Eraser, Pen } from 'lucide-react'

export default function DrawingCanvas({ value, onChange }: { value?: string; onChange: (data: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [color, setColor] = useState('#6366f1')

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    canvas.width = canvas.offsetWidth * 2
    canvas.height = canvas.offsetHeight * 2
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(2, 2)
    ctx.lineCap = 'round'
    ctx.lineWidth = 2
    if (value) {
      const img = new Image()
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.offsetWidth, canvas.offsetHeight)
      img.src = value
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function pos(e: React.PointerEvent) {
    const rect = ref.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function start(e: React.PointerEvent) {
    drawing.current = true
    const p = pos(e)
    const ctx = ref.current!.getContext('2d')!
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return
    const p = pos(e)
    const ctx = ref.current!.getContext('2d')!
    ctx.strokeStyle = color
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
  }
  function end() {
    if (!drawing.current) return
    drawing.current = false
    onChange(ref.current!.toDataURL())
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Pen size={13} className="opacity-50" />
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-7 h-7 p-0 border-0 bg-transparent" />
        <button onClick={() => { const c = ref.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); onChange('') }} className="h-7 px-2 rounded-lg bg-black/5 dark:bg-white/5 text-[9px] font-black uppercase tracking-widest flex items-center gap-1"><Eraser size={11} /> Clear</button>
      </div>
      <canvas
        ref={ref}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        className="w-full h-48 rounded-xl bg-white dark:bg-[#0a1124] border border-black/10 dark:border-white/10 touch-none"
      />
    </div>
  )
}
