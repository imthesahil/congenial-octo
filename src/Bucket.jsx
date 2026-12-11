import { useEffect, useState } from 'react'
import { Plus, Sparkles, Trash2, X } from 'lucide-react'
import { supabase } from './supabase'
import { useOverlay } from './overlay'

export default function Bucket({ me }) {
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)

  useOverlay(open, () => setOpen(false))

  const load = async () => {
    const { data } = await supabase
      .from('bucket')
      .select('*')
      .order('created_at', { ascending: true })
    setItems(data || [])
  }

  useEffect(() => {
    load()
    const ch = supabase
      .channel('bucket')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bucket' }, load)
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [])

  const add = async (e) => {
    e.preventDefault()
    const content = text.trim()
    if (!content || saving) return
    setSaving(true)
    setText('')
    await supabase.from('bucket').insert({ content, author: me })
    setSaving(false)
    load()
  }

  const remove = async (id) => {
    if (!confirm('Delete this?')) return
    await supabase.from('bucket').delete().eq('id', id)
    load()
  }

  return (
    <>
      <div className="px-3 pb-3">
        <button
          onClick={() => setOpen(true)}
          className="w-full flex items-center justify-between bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-sm"
        >
          <span className="flex items-center gap-2">
            <Sparkles size={18} className="text-pink-500" /> Our bucket list
          </span>
          <span className="text-xs text-neutral-500">{items.length}</span>
        </button>
      </div>

      {open && (
        <div
          className="anim-fade fixed inset-0 z-40 bg-black/60 flex items-end md:items-center justify-center"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="anim-sheet w-full max-w-md bg-neutral-900 rounded-t-2xl md:rounded-2xl h-[80dvh] flex flex-col pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
              <p className="font-semibold">Our bucket list</p>
              <button onClick={() => setOpen(false)} className="p-1 text-neutral-400">
                <X size={22} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {items.length === 0 && (
                <p className="text-sm text-neutral-500 text-center py-6">
                  Write your dreams and wishes here
                </p>
              )}
              {items.map((b) => (
                <div
                  key={b.id}
                  className="bg-black rounded-xl p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm whitespace-pre-wrap break-words">{b.content}</p>
                    <p className="text-xs text-neutral-500 capitalize mt-1">{b.author}</p>
                  </div>
                  <button onClick={() => remove(b.id)} className="text-neutral-500 p-1 shrink-0">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={add} className="p-3 border-t border-neutral-800 flex gap-2">
              <input
                className="flex-1 min-w-0 bg-black border border-neutral-800 rounded-full px-4 py-2 text-base outline-none"
                placeholder="Add a dream or wish"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button
                disabled={!text.trim() || saving}
                className="bg-blue-600 rounded-full w-10 h-10 flex items-center justify-center disabled:opacity-40"
              >
                <Plus size={20} />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}