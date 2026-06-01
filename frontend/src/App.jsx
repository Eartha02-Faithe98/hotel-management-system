import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Pricing from './pages/Pricing'
import Settings from './pages/Settings'
import Logs from './pages/Logs'

// 建立全域的 QueryClient，設定預設快取行為
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 60 * 1000, // 1 分鐘
    },
  },
})

const pageMap = {
  dashboard: Dashboard,
  pricing: Pricing,
  settings: Settings,
  logs: Logs,
}

function App() {
  const [activePage, setActivePage] = useState('dashboard')
  const PageComponent = pageMap[activePage] || Dashboard

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen bg-slate-950">
        {/* 固定左側導覽 */}
        <Sidebar activePage={activePage} onNavigate={setActivePage} />

        {/* 主要內容區 */}
        <main className="flex-1 ml-64 min-h-screen">
          {/* 頂部漸層裝飾 */}
          <div className="fixed top-0 left-64 right-0 h-px bg-gradient-to-r from-brand-600/0 via-brand-500/30 to-brand-600/0 z-10 pointer-events-none" />

          <div className="p-8 max-w-7xl mx-auto">
            <PageComponent />
          </div>
        </main>
      </div>
    </QueryClientProvider>
  )
}

export default App
