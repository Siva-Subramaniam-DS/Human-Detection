import { useState, useEffect } from 'react'
import { fetchLogs } from '../hooks/useApi'

export default function Logs() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  
  const [filters, setFilters] = useState({
    aruco_id: '',
    date: '',
    activity: '',
  })

  const loadLogs = async (page = 1) => {
    setLoading(true)
    try {
      const data = await fetchLogs({ ...filters, page })
      setLogs(data.logs || [])
      setPagination({ page: data.page, pages: data.pages, total: data.total })
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLogs(1)
  }, [filters])

  const exportCSV = () => {
    if (!logs.length) return
    const headers = ['Timestamp', 'ArUco ID', 'Name', 'Activity', 'Confidence']
    const rows = logs.map(l => [
      l.timestamp, 
      l.aruco_id, 
      l.name, 
      l.activity, 
      l.confidence
    ])
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `activity_logs_${new Date().toISOString().slice(0,10)}.csv`
    a.click()
  }

  return (
    <div className="flex-col" style={{ height: '100%' }}>
      <header className="page-header">
        <div>
          <h1>Activity Logs</h1>
          <div className="subtitle">Historical tracking of all person activities ({pagination.total} entries)</div>
        </div>
        <button className="btn btn-ghost" onClick={exportCSV}>
          📥 Export CSV
        </button>
      </header>

      <div className="filters-bar">
        <input 
          type="text" 
          placeholder="Filter by ArUco ID..." 
          className="input filter-input"
          value={filters.aruco_id}
          onChange={e => setFilters({...filters, aruco_id: e.target.value})}
        />
        <input 
          type="date" 
          className="input filter-input"
          value={filters.date}
          onChange={e => setFilters({...filters, date: e.target.value})}
        />
        <select 
          className="input filter-input"
          value={filters.activity}
          onChange={e => setFilters({...filters, activity: e.target.value})}
        >
          <option value="">All Activities</option>
          <option value="standing">Standing</option>
          <option value="sitting">Sitting</option>
          <option value="walking">Walking</option>
          <option value="raising_hand">Raising Hand</option>
          <option value="lying_down">Fall / Lying Down</option>
        </select>
        
        {Object.values(filters).some(x => x !== '') && (
          <button className="btn btn-sm btn-ghost" onClick={() => setFilters({aruco_id: '', date: '', activity: ''})}>
            Clear Filters
          </button>
        )}
      </div>

      <div className="panel-body flex-col" style={{ padding: 0 }}>
        {loading ? (
          <div className="flex justify-center p-xl mt-md"><div className="spinner" /></div>
        ) : logs.length === 0 ? (
          <div className="empty-state mt-xl">
            <div className="empty-icon">📂</div>
            <h3>No logs found</h3>
            <p>No activity matches the current filters.</p>
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', borderRadius: 0, flex: 1 }}>
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Name</th>
                  <th>ArUco ID</th>
                  <th>Activity</th>
                  <th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(log => (
                  <tr key={log.log_id}>
                    <td className="font-mono">{new Date(log.timestamp).toLocaleString()}</td>
                    <td style={{ fontWeight: 600 }}>{log.name}</td>
                    <td className="font-mono">#{log.aruco_id}</td>
                    <td>
                      <span className={`badge badge-${log.activity}`}>
                        {log.activity.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="font-mono">{(log.confidence * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination.pages > 1 && (
        <div className="pagination">
          <button 
            className="page-btn" 
            disabled={pagination.page <= 1}
            onClick={() => loadLogs(pagination.page - 1)}
          >
            &lt;
          </button>
          <span className="text-sm text-muted">Page {pagination.page} of {pagination.pages}</span>
          <button 
            className="page-btn" 
            disabled={pagination.page >= pagination.pages}
            onClick={() => loadLogs(pagination.page + 1)}
          >
            &gt;
          </button>
        </div>
      )}
    </div>
  )
}
