import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getBranches, createBranch, deleteBranch,
  getMappings, createMapping, deleteMapping, syncBranch
} from '../lib/api'
import { Hotel, Plus, Trash2, RefreshCw, CheckCircle, XCircle, Link } from 'lucide-react'

const HQ_ROOM_TYPES = ['STD', 'DLX', 'SUITE', 'FAM']

const statusBadge = (status) => {
  if (status === 'active') return <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">啟用</span>
  return <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-600/30 text-slate-400 border border-slate-500/30 font-semibold">停用</span>
}

export default function Settings() {
  const qc = useQueryClient()

  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: getBranches })
  const { data: mappings = [] } = useQuery({ queryKey: ['mappings'], queryFn: getMappings })

  // --- Branch Form State ---
  const [bForm, setBForm] = useState({ name: '', api_endpoint: '', api_key: '', status: 'active' })
  const [bError, setBError] = useState('')

  // --- Mapping Form State ---
  const [mForm, setMForm] = useState({ branch_id: '', hq_room_type: 'STD', branch_room_type: '' })
  const [mError, setMError] = useState('')

  // Mutations
  const createBranchMut = useMutation({
    mutationFn: createBranch,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['branches'] }); setBForm({ name: '', api_endpoint: '', api_key: '', status: 'active' }); setBError('') },
    onError: (e) => setBError(e?.response?.data?.detail || '建立失敗'),
  })
  const deleteBranchMut = useMutation({
    mutationFn: deleteBranch,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['branches'] }),
  })
  const syncMut = useMutation({
    mutationFn: syncBranch,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inventorySummary'] }),
  })
  const createMappingMut = useMutation({
    mutationFn: createMapping,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['mappings'] }); setMForm({ branch_id: '', hq_room_type: 'STD', branch_room_type: '' }); setMError('') },
    onError: (e) => setMError(e?.response?.data?.detail || '建立失敗'),
  })
  const deleteMappingMut = useMutation({
    mutationFn: deleteMapping,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mappings'] }),
  })

  const handleCreateBranch = (e) => {
    e.preventDefault()
    if (!bForm.name || !bForm.api_endpoint || !bForm.api_key) { setBError('所有欄位均為必填'); return }
    createBranchMut.mutate(bForm)
  }

  const handleCreateMapping = (e) => {
    e.preventDefault()
    if (!mForm.branch_id || !mForm.branch_room_type) { setMError('所有欄位均為必填'); return }
    createMappingMut.mutate({ ...mForm, branch_id: parseInt(mForm.branch_id) })
  }

  const branchNameMap = Object.fromEntries(branches.map(b => [b.id, b.name]))

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white neon-glow">映射設定</h1>
        <p className="text-sm text-slate-400 mt-1">管理分館 API 連線與房型對照關係</p>
      </div>

      {/* ========== Branch Management ========== */}
      <div className="glass-card rounded-2xl p-6">
        <h2 className="text-base font-semibold text-white flex items-center gap-2 mb-5">
          <Hotel size={16} className="text-brand-400" /> 分館列表
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left pb-3 text-slate-400 font-medium">ID</th>
                <th className="text-left pb-3 text-slate-400 font-medium">分館名稱</th>
                <th className="text-left pb-3 text-slate-400 font-medium">API 端點</th>
                <th className="text-left pb-3 text-slate-400 font-medium">狀態</th>
                <th className="text-right pb-3 text-slate-400 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {branches.map(b => (
                <tr key={b.id} className="border-b border-slate-800/50 hover:bg-slate-800/20 transition-colors">
                  <td className="py-3 pr-4 text-slate-500 font-mono">#{b.id}</td>
                  <td className="py-3 pr-4 text-white font-medium">{b.name}</td>
                  <td className="py-3 pr-4 text-slate-400 font-mono text-xs truncate max-w-[200px]">{b.api_endpoint}</td>
                  <td className="py-3 pr-4">{statusBadge(b.status)}</td>
                  <td className="py-3 text-right space-x-2">
                    <button
                      onClick={() => syncMut.mutate(b.id)}
                      disabled={syncMut.isPending}
                      title="立即同步此分館"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-700/30 border border-brand-600/30 text-brand-300 text-xs hover:bg-brand-700/50 transition-all disabled:opacity-50"
                    >
                      <RefreshCw size={11} className={syncMut.isPending ? 'animate-spin' : ''} />
                      同步
                    </button>
                    <button
                      onClick={() => { if (window.confirm(`確定刪除「${b.name}」？此操作不可還原。`)) deleteBranchMut.mutate(b.id) }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-900/30 border border-red-700/30 text-red-400 text-xs hover:bg-red-900/50 transition-all"
                    >
                      <Trash2 size={11} /> 刪除
                    </button>
                  </td>
                </tr>
              ))}
              {branches.length === 0 && (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500 italic">尚無分館資料</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Add Branch Form */}
        <form onSubmit={handleCreateBranch} className="mt-6 p-4 bg-slate-800/30 rounded-xl border border-slate-700/30 space-y-3">
          <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2"><Plus size={14} className="text-brand-400" />新增分館</h3>
          {bError && <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg">{bError}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input value={bForm.name} onChange={e => setBForm(p => ({...p, name: e.target.value}))}
              placeholder="分館名稱 (如：台北信義館)"
              className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 placeholder-slate-500 text-sm focus:outline-none focus:border-brand-500/60 transition-colors" />
            <input value={bForm.api_endpoint} onChange={e => setBForm(p => ({...p, api_endpoint: e.target.value}))}
              placeholder="API 端點 (如：http://127.0.0.1:8001)"
              className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 placeholder-slate-500 text-sm focus:outline-none focus:border-brand-500/60 transition-colors" />
            <input value={bForm.api_key} onChange={e => setBForm(p => ({...p, api_key: e.target.value}))}
              placeholder="API Key / 驗證 Token"
              className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 placeholder-slate-500 text-sm focus:outline-none focus:border-brand-500/60 transition-colors" />
            <select value={bForm.status} onChange={e => setBForm(p => ({...p, status: e.target.value}))}
              className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 text-sm focus:outline-none focus:border-brand-500/60 transition-colors">
              <option value="active">啟用</option>
              <option value="inactive">停用</option>
            </select>
          </div>
          <button type="submit" disabled={createBranchMut.isPending}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600/40 border border-brand-500/40 text-brand-200 text-sm font-medium hover:bg-brand-600/60 transition-all disabled:opacity-50">
            <Plus size={14} /> {createBranchMut.isPending ? '建立中…' : '建立分館'}
          </button>
        </form>
      </div>

      {/* ========== Mapping Management ========== */}
      <div className="glass-card rounded-2xl p-6">
        <h2 className="text-base font-semibold text-white flex items-center gap-2 mb-5">
          <Link size={16} className="text-brand-400" /> 房型對照 (Mapping)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left pb-3 text-slate-400 font-medium">所屬分館</th>
                <th className="text-left pb-3 text-slate-400 font-medium">分館原始房型</th>
                <th className="text-left pb-3 text-slate-400 font-medium">→</th>
                <th className="text-left pb-3 text-slate-400 font-medium">總部標準代碼</th>
                <th className="text-right pb-3 text-slate-400 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {mappings.map(m => (
                <tr key={m.id} className="border-b border-slate-800/50 hover:bg-slate-800/20 transition-colors">
                  <td className="py-3 pr-4 text-slate-300">{branchNameMap[m.branch_id] ?? `#${m.branch_id}`}</td>
                  <td className="py-3 pr-4 text-white">{m.branch_room_type}</td>
                  <td className="py-3 pr-4 text-slate-600">→</td>
                  <td className="py-3 pr-4">
                    <span className="px-2 py-0.5 rounded-md bg-brand-700/30 text-brand-300 text-xs font-mono border border-brand-600/30">{m.hq_room_type}</span>
                  </td>
                  <td className="py-3 text-right">
                    <button onClick={() => { if (window.confirm('確定刪除此對照關係？')) deleteMappingMut.mutate(m.id) }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-900/30 border border-red-700/30 text-red-400 text-xs hover:bg-red-900/50 transition-all">
                      <Trash2 size={11} /> 刪除
                    </button>
                  </td>
                </tr>
              ))}
              {mappings.length === 0 && (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500 italic">尚無對照設定</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Add Mapping Form */}
        <form onSubmit={handleCreateMapping} className="mt-6 p-4 bg-slate-800/30 rounded-xl border border-slate-700/30 space-y-3">
          <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2"><Plus size={14} className="text-brand-400" />新增對照</h3>
          {mError && <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg">{mError}</p>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select value={mForm.branch_id} onChange={e => setMForm(p => ({...p, branch_id: e.target.value}))}
              className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 text-sm focus:outline-none focus:border-brand-500/60 transition-colors">
              <option value="">選擇分館…</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input value={mForm.branch_room_type} onChange={e => setMForm(p => ({...p, branch_room_type: e.target.value}))}
              placeholder="分館原始房型名稱 (如：豪華雙人房)"
              className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 placeholder-slate-500 text-sm focus:outline-none focus:border-brand-500/60 transition-colors" />
            <select value={mForm.hq_room_type} onChange={e => setMForm(p => ({...p, hq_room_type: e.target.value}))}
              className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-700/50 text-slate-200 text-sm focus:outline-none focus:border-brand-500/60 transition-colors">
              {HQ_ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <button type="submit" disabled={createMappingMut.isPending}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600/40 border border-brand-500/40 text-brand-200 text-sm font-medium hover:bg-brand-600/60 transition-all disabled:opacity-50">
            <Plus size={14} /> {createMappingMut.isPending ? '建立中…' : '建立對照'}
          </button>
        </form>
      </div>
    </div>
  )
}
