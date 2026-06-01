import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { getBranches, submitBatchPricing } from '../lib/api'
import { SlidersHorizontal, CheckCircle, XCircle, AlertTriangle, ChevronDown } from 'lucide-react'

const HQ_ROOM_TYPES = ['STD', 'DLX', 'SUITE', 'FAM']

function Toggle({ label, checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-all duration-150 ${
        checked
          ? 'bg-brand-600/30 border-brand-500/40 text-brand-200'
          : 'bg-slate-800/40 border-slate-700/40 text-slate-400 hover:border-slate-600/60'
      }`}
    >
      <span className={`w-3.5 h-3.5 rounded-sm border flex-shrink-0 flex items-center justify-center ${checked ? 'bg-brand-500 border-brand-400' : 'border-slate-600'}`}>
        {checked && <svg width="8" height="8" viewBox="0 0 8 8" fill="none"><path d="M1 4L3 6L7 2" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
      </span>
      {label}
    </button>
  )
}

const statusIcon = (s) => {
  if (s === 'success') return <CheckCircle size={13} className="text-emerald-400 inline mr-1" />
  if (s === 'failed') return <XCircle size={13} className="text-red-400 inline mr-1" />
  return <AlertTriangle size={13} className="text-amber-400 inline mr-1" />
}

export default function Pricing() {
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: getBranches })

  const [selBranches, setSelBranches] = useState(new Set())
  const [selRooms, setSelRooms] = useState(new Set(['STD']))
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [price, setPrice] = useState('')
  const [formError, setFormError] = useState('')
  const [result, setResult] = useState(null)

  const toggleBranch = (id) => setSelBranches(prev => {
    const n = new Set(prev)
    n.has(id) ? n.delete(id) : n.add(id)
    return n
  })
  const toggleRoom = (r) => setSelRooms(prev => {
    const n = new Set(prev)
    n.has(r) ? n.delete(r) : n.add(r)
    return n
  })

  const pricingMut = useMutation({
    mutationFn: submitBatchPricing,
    onSuccess: (data) => { setResult(data); setFormError('') },
    onError: (e) => setFormError(e?.response?.data?.detail || '操作失敗，請稍後再試'),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    setResult(null)
    if (selBranches.size === 0) { setFormError('請至少選擇一個分館'); return }
    if (selRooms.size === 0) { setFormError('請至少選擇一個房型'); return }
    if (!startDate || !endDate) { setFormError('請選擇日期區間'); return }
    if (startDate > endDate) { setFormError('開始日期不得大於結束日期'); return }
    if (!price || isNaN(parseFloat(price)) || parseFloat(price) <= 0) { setFormError('請輸入有效的正數房價'); return }

    pricingMut.mutate({
      branch_ids: [...selBranches],
      hq_room_types: [...selRooms],
      start_date: startDate,
      end_date: endDate,
      price: parseFloat(price),
    })
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white neon-glow">批量房價調控台</h1>
        <p className="text-sm text-slate-400 mt-1">一次性更新多個分館、多種房型、跨日期的房價設定</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Column 1: Branch & Room Selection */}
        <div className="xl:col-span-2 space-y-5">
          {/* Branch Selector */}
          <div className="glass-card rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-brand-700/40 border border-brand-600/30 flex items-center justify-center text-brand-300 text-xs font-bold">1</span>
              選擇分館
            </h2>
            <div className="flex flex-wrap gap-2">
              {branches.filter(b => b.status === 'active').map(b => (
                <Toggle
                  key={b.id}
                  label={b.name}
                  checked={selBranches.has(b.id)}
                  onChange={() => toggleBranch(b.id)}
                />
              ))}
              {branches.filter(b => b.status === 'active').length === 0 && (
                <p className="text-slate-500 text-sm italic">尚無啟用的分館，請先在「映射設定」頁面新增</p>
              )}
            </div>
          </div>

          {/* Room Type Selector */}
          <div className="glass-card rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-brand-700/40 border border-brand-600/30 flex items-center justify-center text-brand-300 text-xs font-bold">2</span>
              選擇房型 (總部標準代碼)
            </h2>
            <div className="flex flex-wrap gap-2">
              {HQ_ROOM_TYPES.map(r => (
                <Toggle key={r} label={r} checked={selRooms.has(r)} onChange={() => toggleRoom(r)} />
              ))}
            </div>
          </div>

          {/* Date Range */}
          <div className="glass-card rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-brand-700/40 border border-brand-600/30 flex items-center justify-center text-brand-300 text-xs font-bold">3</span>
              設定日期區間
            </h2>
            <div className="flex items-center gap-3 flex-wrap">
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 text-sm focus:outline-none focus:border-brand-500/60 transition-colors [color-scheme:dark]" />
              <span className="text-slate-500">至</span>
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 text-sm focus:outline-none focus:border-brand-500/60 transition-colors [color-scheme:dark]" />
            </div>
          </div>
        </div>

        {/* Column 2: Price Input & Submit */}
        <div className="space-y-5">
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-brand-700/40 border border-brand-600/30 flex items-center justify-center text-brand-300 text-xs font-bold">4</span>
              設定新房價 (TWD)
            </h2>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium">NT$</span>
              <input
                type="number"
                value={price}
                onChange={e => setPrice(e.target.value)}
                placeholder="0"
                min="0"
                step="100"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-900/60 border border-slate-700/50 text-white text-xl font-bold focus:outline-none focus:border-brand-500/60 transition-colors placeholder-slate-600"
              />
            </div>

            {/* Preview Box */}
            <div className="bg-slate-900/50 border border-slate-700/30 rounded-xl p-4 text-xs space-y-2 text-slate-400">
              <p className="font-semibold text-slate-300 mb-2">調價預覽</p>
              <p>分館：<span className="text-white">{selBranches.size} 間</span></p>
              <p>房型：<span className="text-white">{[...selRooms].join(', ') || '—'}</span></p>
              <p>日期：<span className="text-white">{startDate || '—'} 至 {endDate || '—'}</span></p>
              <p>新房價：<span className="text-brand-300 font-bold">NT$ {price || '—'}</span></p>
            </div>

            {formError && (
              <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg">{formError}</p>
            )}

            <button
              type="submit"
              disabled={pricingMut.isPending}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 text-white font-semibold text-sm shadow-lg hover:from-brand-500 hover:to-brand-400 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <SlidersHorizontal size={15} />
              {pricingMut.isPending ? '下發指令中…' : '執行批量調價'}
            </button>
          </div>
        </div>
      </form>

      {/* Result Panel */}
      {result && (
        <div className="glass-card rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <CheckCircle size={15} className="text-emerald-400" />
            調價結果報告
          </h2>
          <div className="grid grid-cols-3 gap-4 mb-5">
            <div className="bg-slate-800/40 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{result.summary?.total_commands}</p>
              <p className="text-xs text-slate-400 mt-1">總指令數</p>
            </div>
            <div className="bg-emerald-900/20 border border-emerald-700/20 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-emerald-300">{result.summary?.success_count}</p>
              <p className="text-xs text-slate-400 mt-1">成功</p>
            </div>
            <div className="bg-red-900/20 border border-red-700/20 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-red-300">{result.summary?.failed_count}</p>
              <p className="text-xs text-slate-400 mt-1">失敗</p>
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-1.5">
            {result.summary?.details?.map((d, i) => (
              <div key={i} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs ${d.status === 'success' ? 'bg-emerald-900/10' : 'bg-red-900/10'}`}>
                {statusIcon(d.status)}
                <span className="text-slate-300 font-medium">{d.branch_name}</span>
                <span className="text-slate-500">{d.date}</span>
                <span className="px-1.5 py-0.5 rounded bg-brand-800/40 text-brand-300 font-mono">{d.room_type}</span>
                {d.error && <span className="text-red-400 ml-auto">{d.error}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
