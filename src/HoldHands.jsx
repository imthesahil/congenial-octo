import { useEffect, useRef, useState } from 'react'
import { HeartHandshake } from 'lucide-react'
import { supabase } from './supabase'

export default function HoldHands({ me }) {
  const other = me === 'manjula' ? 'sahil' : 'manjula'
  const name = other[0].toUpperCase() + other.slice(1)
  const [mine, setMine] = useState(false)
  const [theirs, setTheirs] = useState(false)
  const chRef = useRef(null)
  const timer = useRef(null)
  const beat = useRef(null)

  const send = (holding) =>
    chRef.current?.send({ type: 'broadcast', event: 'hold', payload: { user: me, holding } })

  useEffect(() => {
    const ch = supabase.channel('hands', { config: { broadcast: { self: false } } })
    ch.on('broadcast', { event: 'hold' }, ({ payload }) => {
      if (payload.user !== other) return
      clearTimeout(timer.current)
      setTheirs(payload.holding)
      if (payload.holding) timer.current = setTimeout(() => setTheirs(false), 2000)
    }).subscribe()
    chRef.current = ch

    const onHide = () => {
      if (document.visibilityState !== 'visible') release()
    }
    document.addEventListener('visibilitychange', onHide)

    return () => {
      document.removeEventListener('visibilitychange', onHide)
      clearTimeout(timer.current)
      clearInterval(beat.current)
      supabase.removeChannel(ch)
    }
  }, [])

  const press = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setMine(true)
    send(true)
    clearInterval(beat.current)
    beat.current = setInterval(() => send(true), 700)
  }

  const release = () => {
    clearInterval(beat.current)
    setMine(false)
    send(false)
  }

  const together = mine && theirs

  useEffect(() => {
    if (!together) return
    navigator.vibrate?.([120, 80, 120])
    const t = setInterval(() => navigator.vibrate?.([120, 80, 120]), 900)
    return () => {
      clearInterval(t)
      navigator.vibrate?.(0)
    }
  }, [together])

  useEffect(() => {
    if (theirs && !mine) navigator.vibrate?.(60)
  }, [theirs])

  const label = together
    ? 'Holding hands'
    : mine
    ? `Waiting for ${name}...`
    : theirs
    ? `${name} is holding on, join them`
    : 'Hold hands'
  const sub = together
    ? 'Feel that? That is us.'
    : mine
    ? 'Keep holding'
    : 'Press and hold, together'

  return (
    <div className="px-3 pb-3">
      <div
        onPointerDown={press}
        onPointerUp={release}
        onPointerCancel={release}
        onContextMenu={(e) => e.preventDefault()}
        style={{ touchAction: 'none', WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
        className={`relative h-44 rounded-3xl flex flex-col items-center justify-center gap-2 border-2 transition-all duration-300 select-none cursor-pointer ${
          together
            ? 'bg-blue-600 border-pink-300 shadow-[0_0_48px_rgba(255,92,138,0.9)] scale-[1.02]'
            : mine
            ? 'bg-neutral-800 border-pink-500'
            : theirs
            ? 'bg-neutral-900 border-pink-500 animate-pulse shadow-[0_0_24px_rgba(255,92,138,0.5)]'
            : 'bg-neutral-900 border-neutral-800'
        }`}
      >
        <HeartHandshake
          size={64}
          className={together ? 'animate-pulse' : 'text-pink-500'}
          strokeWidth={1.6}
        />
        <div className="text-center px-4">
          <div className="font-semibold">{label}</div>
          <div className="text-xs opacity-70">{sub}</div>
        </div>
      </div>
    </div>
  )
}