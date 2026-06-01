import { useQuery } from '@tanstack/react-query'
import { getPricingLogs } from '../lib/api'
import { FileText, CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react'

const statusConfig = {
  success: { icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', label: '成功' },
  failed:  { icon: XCircle,     color: 'text-red-400',     bg: 'bg-red-500/10 border-red-500/20',       label: '失敗' },
  pending: { icon: Clock,       color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/20',   label: '等待中' },
}

function StatusBadge({ status }) {
  const cfg = statusConfig[status] || statusConfig.pending
  const Icon = cfg.icon
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${cfg.bg} ${cfg.color}`}>
      <Icon size={10} /> {cfg.label}
    </span>
  )
}

export default function Logs() {
  const { data: logs = [], isLoading, isError } = useQuery({
    queryKey: ['pricingLogs'],
    queryFn: getPricingLogs,
    refetchInterval: 30 * 1000, // 每 30 秒自動刷新
  })

  const successCount = logs.filter(l => l.status === 'success').length
  const failedCount  = logs.filter(l => l.status === 'failed').length
  const pendingCount = logs.filter(l => l.status === 'pending').length

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white neon-glow">操作審計日誌</h1>
        <p className="text-sm text-slate-400 mt-1">完整記錄所有調價指令的下發狀態與結果</p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="glass-card rounded-xl p-4 flex items-center gap-3">
          <CheckCircle size={20} className="text-emerald-400 flex-shrink-0" />
          <div>
            <p className="text-xl font-bold text-white">{successCount}</p>
            <p className="text-xs text-slate-400">成功指令</p>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4 flex items-center gap-3">
          <XCircle size={20} className="text-red-400 flex-shrink-0" />
          <div>
            <p className="text-xl font-bold text-white">{failedCount}</p>
            <p className="text-xs text-slate-400">失敗指令</p>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4 flex items-center gap-3">
          <Clock size={20} className="text-amber-400 flex-shrink-0" />
          <div>
            <p className="text-xl font-bold text-white">{pendingCount}</p>
            <p className="text-xs text-slate-400">等待中</p>
          </div>
        </div>
      </div>

      {/* Log Table */}
      <div className="glass-card rounded-2xl p-6">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-5">
          <FileText size={14} className="text-brand-400" /> 調價日誌明細
          <span className="ml-auto text-xs text-slate-500 font-normal">每 30 秒自動刷新</span>
        </h2>

        {isLoading && (
          <div className="flex items-center justify-center py-10">
            <div className="w-6 h-6 border-2 border-brand-400 border-t-transparent rounded-full animate-spin" />
            <span className="ml-3 text-slate-400 text-sm">載入中…</span>
          </div>
        )}

        {isError && (
          <div className="text-center py-10 text-red-400">
            <AlertTriangle size={24} className="mx-auto mb-2" />
            <p>無法載入日誌資料</p>
          </div>
        )}

        {!isLoading && !isError && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/50 text-slate-400 font-medium text-xs">
                  <th className="text-left pb-3 pr-4">ID</th>
                  <th className="text-left pb-3 pr-4">分館 ID</th>
                  <th className="text-left pb-3 pr-4">房型</th>
                  <th className="text-left pb-3 pr-4">目標日期</th>
                  <th className="text-left pb-3 pr-4">設定房價</th>
                  <th className="text-left pb-3 pr-4">狀態</th>
                  <th className="text-left pb-3 pr-4">建立時間</th>
                  <th className="text-left pb-3">錯誤訊息</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(log => (
                  <tr key={log.id} className="border-b border-slate-800/30 hover:bg-slate-800/20 transition-colors">
                    <td className="py-2.5 pr-4 text-slate-500 font-mono text-xs">#{log.id}</td>
                    <td className="py-2.5 pr-4 text-slate-400 font-mono text-xs">#{log.branch_id}</td>
                    <td className="py-2.5 pr-4">
                      <span className="px-2 py-0.5 rounded bg-brand-800/40 text-brand-300 font-mono text-xs border border-brand-700/30">{log.hq_room_type}</span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-300 text-xs">{log.target_date}</td>
                    <td className="py-2.5 pr-4 text-white font-semibold text-xs">NT$ {log.new_price.toLocaleString()}</td>
                    <td className="py-2.5 pr-4"><StatusBadge status={log.status} /></td>
                    <td className="py-2.5 pr-4 text-slate-500 text-xs whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2.5 text-red-400 text-xs max-w-[200px] truncate" title={log.error_msg}>
                      {log.error_msg || '—'}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500 italic">
                      <FileText size={28} className="mx-auto mb-3 opacity-30" />
                      尚無調價操作記錄
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
