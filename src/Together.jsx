import { useEffect, useState } from 'react'
import { Heart, Plus, Trash2, X } from 'lucide-react'
import { supabase } from './supabase'
import { useOverlay } from './overlay'
import Bucket from './Bucket'
import Surprises from './Surprises'
import HoldHands from './HoldHands'

const START = new Date(2025, 9, 30)
const MS = 86400000

const sod = (d) => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}
const daysBetween = (a, b) => Math.round((sod(b) - sod(a)) / MS)
const toDate = (iso) => new Date(iso + 'T00:00:00')
const pad = (n) => String(n).padStart(2, '0')
const todayKey = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const left = (iso) => {
  const n = daysBetween(new Date(), toDate(iso))
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `in ${n} days`
}

export default function Together({ me }) {
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [saving, setSaving] = useState(false)

  useOverlay(open, () => setOpen(false))

  const load = async () => {
    const { data } = await supabase.from('countdowns').select('*').order('date', { ascending: true })
    setItems(data || [])
  }

  useEffect(() => {
    load()
    const ch = supabase
      .channel('countdowns')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'countdowns' }, load)
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [])

  const upcoming = items.filter((c) => daysBetween(new Date(), toDate(c.date)) >= 0)
  const days = daysBetween(START, new Date())

  const add = async () => {
    if (!title.trim() || !date || saving) return
    setSaving(true)
    await supabase.from('countdowns').insert({ title: title.trim(), date, created_by: me })
    setTitle('')
    setDate('')
    setSaving(false)
    load()
  }

  const remove = async (c) => {
    if (!confirm(`Delete "${c.title}"?`)) return
    await supabase.from('countdowns').delete().eq('id', c.id)
    load()
  }

  return (
    <div>
      <div className="m-3 rounded-2xl bg-blue-600 p-4 text-white">
        <div className="text-xs opacity-80">
          Together since {START.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}
        </div>
        <div className="flex items-end gap-2">
          <span className="text-4xl font-bold leading-none">{days}</span>
          <span className="pb-0.5">days</span>
          <Heart size={20} className="mb-1 fill-white" />
        </div>
      </div>

      
      <Bucket me={me} />
      <Surprises me={me} />
      <HoldHands me={me} />

      <div className="flex gap-2 overflow-x-auto px-3 pb-3 [scrollbar-width:none]">
        {upcoming.slice(0, 5).map((c) => (
          <button
            key={c.id}
            onClick={() => setOpen(true)}
            className="shrink-0 bg-neutral-900 border border-neutral-800 rounded-full px-3 py-1.5 text-xs"
          >
            {c.title} - <span className="text-blue-500">{left(c.date)}</span>
          </button>
        ))}
        <button
          onClick={() => setOpen(true)}
          className="shrink-0 border border-dashed border-neutral-700 rounded-full px-3 py-1.5 text-xs text-neutral-400 flex items-center gap-1"
        >
          <Plus size={12} /> Countdown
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
              <p className="font-semibold">Countdowns</p>
              <button onClick={() => setOpen(false)} className="p-1 text-neutral-400">
                <X size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {upcoming.length === 0 && (
                <p className="text-sm text-neutral-500 text-center py-2">No countdowns yet</p>
              )}
              {upcoming.map((c) => (
                <div key={c.id} className="bg-black rounded-xl p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm break-words">{c.title}</p>
                    <p className="text-xs text-neutral-500">
                      {toDate(c.date).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}
                      {' - '}
                      <span className="text-blue-500">{left(c.date)}</span>
                    </p>
                  </div>
                  <button onClick={() => remove(c)} className="text-neutral-500 p-1 shrink-0">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-neutral-800 space-y-2">
              <input
                className="w-full bg-black border border-neutral-800 rounded-xl px-3 py-2 text-base outline-none"
                placeholder="e.g. Meeting, Anniversary"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <input
                type="date"
                min={todayKey()}
                className="w-full bg-black border border-neutral-800 rounded-xl px-3 py-2 text-base outline-none"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
              <button
                onClick={add}
                disabled={!title.trim() || !date || saving}
                className="w-full bg-blue-600 rounded-xl py-3 text-sm font-medium disabled:opacity-40"
              >
                {saving ? 'Saving...' : 'Add countdown'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
