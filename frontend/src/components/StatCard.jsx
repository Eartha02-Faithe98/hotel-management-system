export default function StatCard({ label, value, icon: Icon, color = 'brand', sub }) {
  const colorMap = {
    brand: 'from-brand-500/20 to-brand-600/10 border-brand-500/20 text-brand-300',
    green: 'from-emerald-500/20 to-emerald-600/10 border-emerald-500/20 text-emerald-300',
    amber: 'from-amber-500/20 to-amber-600/10 border-amber-500/20 text-amber-300',
    red:   'from-red-500/20 to-red-600/10 border-red-500/20 text-red-300',
  }
  const cls = colorMap[color] || colorMap.brand

  return (
    <div className={`glass-card rounded-2xl p-5 bg-gradient-to-br border ${cls}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">{label}</p>
          <p className="text-3xl font-bold text-white">{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br ${cls}`}>
            <Icon size={18} className="opacity-80" />
          </div>
        )}
      </div>
    </div>
  )
}
