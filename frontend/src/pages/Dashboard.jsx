import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getInventorySummary, syncAllBranches } from '../lib/api'
import { Hotel, RefreshCw, Activity, AlertTriangle, CheckCircle } from 'lucide-react'
import StatCard from '../components/StatCard'
import InventoryHeatmap from '../components/InventoryHeatmap'

export default function Dashboard() {
  const queryClient = useQueryClient()

  // 取得庫存摘要，每 5 分鐘自動重新請求
  const { data: summary, isLoading, isError, dataUpdatedAt } = useQuery({
    queryKey: ['inventorySummary'],
    queryFn: getInventorySummary,
    refetchInterval: 5 * 60 * 1000,
    staleTime: 4 * 60 * 1000,
  })

  // 手動同步全館觸發
  const syncMutation = useMutation({
    mutationFn: syncAllBranches,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventorySummary'] })
    },
  })

  // 計算關鍵統計指標
  const totalBranches = summary?.length ?? 0
  const totalRooms = summary?.reduce((acc, b) => acc + b.data.reduce((s, d) => s + d.available, 0), 0) ?? 0
  const lowStockBranches = summary?.filter(b => b.data.some(d => d.available <= 3)).length ?? 0
  const healthyBranches = totalBranches - lowStockBranches

  const lastUpdatedStr = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '—'

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white neon-glow">集團庫存總覽</h1>
          <p className="text-sm text-slate-400 mt-1">
            全館即時剩餘房量 · 最後更新：
            <span className="text-brand-300 font-medium ml-1">{lastUpdatedStr}</span>
            <span className="ml-2 text-xs text-slate-600">(每 5 分鐘自動刷新)</span>
          </p>
        </div>
        <button
          onClick={() => syncMutation.mutate()}
          disabled={syncMutation.isPending}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600/40 border border-brand-500/40 text-brand-200 hover:bg-brand-600/60 text-sm font-medium transition-all disabled:opacity-50"
        >
          <RefreshCw size={14} className={syncMutation.isPending ? 'animate-spin' : ''} />
          {syncMutation.isPending ? '同步中...' : '立即同步'}
        </button>
      </div>

      {/* Key Metrics Row */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="總館別數" value={totalBranches} icon={Hotel} color="brand" sub="已連線分館" />
        <StatCard label="總可用房量" value={totalRooms} icon={Activity} color="green" sub="所有房型加總" />
        <StatCard label="庫存預警" value={lowStockBranches} icon={AlertTriangle} color="amber" sub="剩餘 ≤ 3 間" />
        <StatCard label="狀態良好" value={healthyBranches} icon={CheckCircle} color="green" sub="庫存充裕分館" />
      </div>

      {/* Loading/Error States */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <div className="w-10 h-10 border-2 border-brand-400 border-t-transparent rounded-full animate-spin" />
          <span className="ml-4 text-slate-400">正在載入庫存資料…</span>
        </div>
      )}

      {isError && (
        <div className="glass-card rounded-2xl p-6 border border-red-500/30 bg-red-500/5 text-center">
          <AlertTriangle size={32} className="text-red-400 mx-auto mb-3" />
          <p className="text-red-300 font-semibold">無法連接後端 API</p>
          <p className="text-slate-400 text-sm mt-1">請確認 FastAPI 後端服務 (port 8000) 已啟動</p>
        </div>
      )}

      {/* Sync Feedback */}
      {syncMutation.isSuccess && (
        <div className="glass-card rounded-xl px-5 py-3 border border-emerald-500/30 bg-emerald-500/5 text-sm text-emerald-300 flex items-center gap-2">
          <CheckCircle size={14} />
          同步完成！成功 {syncMutation.data?.summary?.success_count ?? 0} 間，失敗 {syncMutation.data?.summary?.failed_count ?? 0} 間。
        </div>
      )}

      {/* Branch Inventory Cards */}
      {!isLoading && !isError && summary?.map(branch => (
        <div key={branch.branch_id} className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500/30 to-brand-700/20 border border-brand-500/30 flex items-center justify-center">
              <Hotel size={14} className="text-brand-300" />
            </div>
            <div>
              <h2 className="font-semibold text-white text-base">{branch.branch_name}</h2>
              <p className="text-xs text-slate-500">Branch ID: {branch.branch_id}</p>
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              <span className="text-xs text-emerald-400 font-medium">線上</span>
            </div>
          </div>
          <InventoryHeatmap branch={branch} />
        </div>
      ))}

      {!isLoading && !isError && summary?.length === 0 && (
        <div className="glass-card rounded-2xl p-10 text-center border border-slate-700/30">
          <Hotel size={40} className="text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400 font-medium">尚未新增任何分館</p>
          <p className="text-slate-600 text-sm mt-1">請前往「映射設定」頁面新增分館並設定 API Key</p>
        </div>
      )}
    </div>
  )
}
