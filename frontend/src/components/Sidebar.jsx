import { LayoutDashboard, Hotel, SlidersHorizontal, FileText, RefreshCw } from 'lucide-react'

const navItems = [
  { id: 'dashboard', label: '庫存總覽', icon: LayoutDashboard },
  { id: 'pricing',   label: '房價調控台', icon: SlidersHorizontal },
  { id: 'settings',  label: '映射設定', icon: Hotel },
  { id: 'logs',      label: '操作日誌', icon: FileText },
]

export default function Sidebar({ activePage, onNavigate }) {
  return (
    <aside className="flex flex-col w-64 min-h-screen glass-panel border-r border-slate-700/50 fixed top-0 left-0 z-20">
      {/* Logo / Header */}
      <div className="px-6 py-6 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center shadow-lg neon-border">
            <Hotel size={18} className="text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-tight neon-glow">Hotel CRS</p>
            <p className="text-[10px] text-slate-400 uppercase tracking-widest">Central System</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-6 space-y-1">
        {navItems.map(({ id, label, icon: Icon }) => {
          const isActive = activePage === id
          return (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              className={`
                w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium
                transition-all duration-200 group
                ${isActive
                  ? 'bg-brand-600/30 text-brand-300 border border-brand-500/30 shadow-md'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                }
              `}
            >
              <Icon
                size={16}
                className={isActive ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300'}
              />
              {label}
              {isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse" />
              )}
            </button>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-slate-700/50">
        <p className="text-[11px] text-slate-500">CRS MVP v1.0.0</p>
        <p className="text-[10px] text-slate-600 mt-0.5">© 2026 Hotel Group</p>
      </div>
    </aside>
  )
}
