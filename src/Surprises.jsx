import { useEffect, useRef, useState } from 'react'
import { Gift, Send, X } from 'lucide-react'
import { supabase } from './supabase'
import { useOverlay } from './overlay'

function ScratchCard({ text, onStart }) {
  const ref = useRef(null)
  const drawing = useRef(false)
  const last = useRef(null)
  const moves = useRef(0)
  const [cleared, setCleared] = useState(false)

  useEffect(() => {
    const c = ref.current
    const r = c.getBoundingClientRect()
    c.width = r.width
    c.height = r.height
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, c.width, c.height)
    g.addColorStop(0, '#ff6b95')
    g.addColorStop(1, '#b3124f')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.font = '600 18px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Scratch to reveal', c.width / 2, c.height / 2)
  }, [])

  const pos = (e) => {
    const r = ref.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const erase = (a, b) => {
    const ctx = ref.current.getContext('2d')
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineWidth = 44
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }

  const check = () => {
    const c = ref.current
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let clear = 0
    let total = 0
    for (let i = 3; i < d.length; i += 64) {
      total++
      if (d[i] === 0) clear++
    }
    if (clear / total > 0.5) setCleared(true)
  }

  const down = (e) => {
    ref.current.setPointerCapture(e.pointerId)
    drawing.current = true
    last.current = pos(e)
    onStart()
    erase(last.current, last.current)
  }

  const move = (e) => {
    if (!drawing.current) return
    const p = pos(e)
    erase(last.current, p)
    last.current = p
    moves.current++
    if (moves.current % 12 === 0) check()
  }

  const up = () => {
    drawing.current = false
    check()
  }

  return (
    <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-neutral-900 select-none">
      <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-lg font-medium break-words whitespace-pre-wrap">
        {text}
      </div>
      <canvas
        ref={ref}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        style={{ touchAction: 'none' }}
        className={`absolute inset-0 w-full h-full transition-opacity duration-500 ${
          cleared ? 'opacity-0 pointer-events-none' : ''
        }`}
      />
    </div>
  )
}

function ScratchView({ s, onClose, onOpened }) {
  useOverlay(true, onClose)
  const [text, setText] = useState('')
  const started = useRef(false)

  const start = async () => {
    if (started.current) return
    started.current = true
    const { data } = await supabase.rpc('reveal_surprise', { sid: s.id })
    setText(data || 'This surprise was already opened.')
    onOpened()
  }

  return (
    <div
      className="anim-fade fixed inset-0 z-50 bg-[rgba(0,0,0,0.85)] flex items-center justify-center p-6"
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-3">
        <div className="flex items-center justify-between text-[#ffffff]">
          <p className="font-semibold capitalize">A surprise from {s.sender}</p>
          <button onClick={onClose} className="p-1">
            <X size={22} />
          </button>
        </div>
        <ScratchCard text={text} onStart={start} />
        <p className="text-xs text-center text-[rgba(255,255,255,0.7)]">
          You can see this only once. When you close it, it is gone.
        </p>
      </div>
    </div>
  )
}

export default function Surprises({ me }) {
  const other = me === 'manjula' ? 'sahil' : 'manjula'
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sentOk, setSentOk] = useState(false)

  useOverlay(open, () => setOpen(false))

  const load = async () => {
    const { data } = await supabase
      .from('surprises')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30)
    setItems(data || [])
  }

  useEffect(() => {
    load()
    const ch = supabase
      .channel('surprises')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'surprises' }, load)
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [])

  const pending = items.filter((i) => i.recipient === me && !i.opened_at)
  const mine = items.filter((i) => i.sender === me).slice(0, 5)

  const send = async (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t || sending) return
    setSending(true)
    const { error } = await supabase.rpc('send_surprise', { rcpt: other, txt: t })
    if (!error) {
      setText('')
      setSentOk(true)
      setTimeout(() => setSentOk(false), 2000)
    }
    setSending(false)
    load()
  }

  return (
    <>
      <div className="px-3 pb-3">
        <button
          onClick={() => setOpen(true)}
          className={`w-full flex items-center justify-between rounded-xl px-4 py-3 text-sm border ${
            pending.length
              ? 'bg-red-600 border-red-500 text-[#ffffff] animate-pulse shadow-[0_0_18px_rgba(239,68,68,0.7)]'
              : 'bg-neutral-900 border-neutral-800'
          }`}
        >
          <span className="flex items-center gap-2">
            <Gift size={18} className={pending.length ? '' : 'text-pink-500'} />
            {pending.length ? 'You have a surprise!' : 'Surprises'}
          </span>
          {pending.length > 0 && <span className="text-xs font-bold">{pending.length}</span>}
        </button>
      </div>

      {open && (
        <div
          className="anim-fade fixed inset-0 z-40 bg-black/60 flex items-end md:items-center justify-center"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="anim-sheet w-full max-w-md bg-neutral-900 rounded-t-2xl md:rounded-2xl max-h-[85dvh] flex flex-col pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
              <p className="font-semibold">Surprises</p>
              <button onClick={() => setOpen(false)} className="p-1 text-neutral-400">
                <X size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {pending.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActive(s)}
                  className="w-full rounded-xl p-4 text-left bg-red-600 text-[#ffffff] animate-pulse flex items-center gap-3"
                >
                  <Gift size={24} />
                  <span>
                    <span className="font-semibold capitalize">{s.sender}</span> sent you a surprise
                    <span className="block text-xs opacity-80">Tap to scratch</span>
                  </span>
                </button>
              ))}

              <form onSubmit={send} className="space-y-2">
                <p className="text-sm font-medium capitalize">Send a surprise to {other}</p>
                <textarea
                  rows={3}
                  maxLength={300}
                  className="w-full bg-black border border-neutral-800 rounded-xl p-3 text-base outline-none"
                  placeholder="A secret message, a compliment, a promise..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <button
                  disabled={!text.trim() || sending}
                  className="w-full bg-blue-600 rounded-xl py-3 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  <Send size={16} /> {sentOk ? 'Sent!' : sending ? 'Sending...' : 'Send surprise'}
                </button>
              </form>

              {mine.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs text-neutral-500">Sent by you</p>
                  {mine.map((s) => (
                    <div key={s.id} className="flex justify-between text-sm bg-black rounded-lg px-3 py-2">
                      <span className="capitalize">To {s.recipient}</span>
                      <span className={s.opened_at ? 'text-blue-500' : 'text-neutral-500'}>
                        {s.opened_at ? 'Opened' : 'Waiting'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {active && <ScratchView s={active} onClose={() => setActive(null)} onOpened={load} />}
    </>
  )
}