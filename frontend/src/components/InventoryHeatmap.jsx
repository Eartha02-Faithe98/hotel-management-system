/**
 * 顯示單一分館的庫存熱力圖行
 * available: 剩餘房量
 *   0       → 紅色 (超緊張)
 *   1-3     → 橘色
 *   4-8     → 黃色
 *   9+      → 綠色
 */
function HeatCell({ available, date }) {
  let bg, text
  if (available === 0) {
    bg = 'bg-red-500/20 border-red-500/40 text-red-300'
    text = '滿'
  } else if (available <= 3) {
    bg = 'bg-orange-500/20 border-orange-500/40 text-orange-300'
    text = available
  } else if (available <= 8) {
    bg = 'bg-amber-400/20 border-amber-400/40 text-amber-200'
    text = available
  } else {
    bg = 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
    text = available
  }

  return (
    <div
      title={`${date} — 剩餘 ${available} 間`}
      className={`flex flex-col items-center justify-center rounded-lg border text-xs font-bold w-12 h-12 cursor-default transition-transform hover:scale-110 ${bg}`}
    >
      <span className="text-[10px] text-slate-400">{date.slice(5)}</span>
      <span>{text}</span>
    </div>
  )
}

export default function InventoryHeatmap({ branch }) {
  // 整理成 { date: { roomType: available } }
  const dateMap = {}
  const roomTypes = new Set()
  for (const item of branch.data) {
    if (!dateMap[item.date]) dateMap[item.date] = {}
    dateMap[item.date][item.room_type] = item.available
    roomTypes.add(item.room_type)
  }
  const sortedDates = Object.keys(dateMap).sort()
  const sortedRooms = [...roomTypes].sort()

  if (sortedDates.length === 0) {
    return (
      <p className="text-xs text-slate-500 italic py-2">尚無庫存資料，請先執行同步</p>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="text-xs">
        <thead>
          <tr>
            <th className="text-left text-slate-500 pr-4 pb-2 font-medium w-16">房型</th>
            {sortedDates.map(d => (
              <th key={d} className="pb-2 pr-1 text-slate-500 font-medium">{d.slice(5)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedRooms.map(rt => (
            <tr key={rt}>
              <td className="pr-4 py-1 text-slate-300 font-semibold whitespace-nowrap">{rt}</td>
              {sortedDates.map(d => {
                const avail = dateMap[d]?.[rt] ?? '-'
                if (avail === '-') {
                  return <td key={d} className="pr-1 py-1"><div className="w-12 h-12 rounded-lg border border-slate-700/30 bg-slate-800/20 flex items-center justify-center text-slate-600">-</div></td>
                }
                return (
                  <td key={d} className="pr-1 py-1">
                    <HeatCell available={avail} date={d} />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
