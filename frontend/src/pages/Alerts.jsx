import { useState, useEffect } from 'react'
import { fetchAlerts, resolveAlert, deleteAlert } from '../hooks/useApi'

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showResolved, setShowResolved] = useState(false)

  const loadAlerts = async () => {
    setLoading(true)
    try {
      const data = await fetchAlerts(showResolved)
      setAlerts(data.alerts || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAlerts()
  }, [showResolved])

  const handleResolve = async (id) => {
    try {
      await resolveAlert(id)
      loadAlerts()
    } catch (e) {
      alert('Failed: ' + e.message)
    }
  }

  const handleDelete = async (id) => {
    if(!window.confirm('Delete this alert permanently?')) return
    try {
      await deleteAlert(id)
      setAlerts(prev => prev.filter(a => a.alert_id !== id))
    } catch (e) {
      alert('Failed: ' + e.message)
    }
  }

  return (
    <div className="flex-col" style={{ height: '100%' }}>
      <header className="page-header">
        <div>
          <h1>System Alerts</h1>
          <div className="subtitle">Critical events requiring attention</div>
        </div>
        <div className="flex gap-sm">
          <button 
            className={`btn ${!showResolved ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setShowResolved(false)}
          >
            Unresolved
          </button>
          <button 
            className={`btn ${showResolved ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setShowResolved(true)}
          >
            All Alerts
          </button>
        </div>
      </header>

      <div className="panel-body flex-col gap-md">
        {loading ? (
          <div className="flex justify-center p-xl"><div className="spinner" /></div>
        ) : alerts.length === 0 ? (
          <div className="empty-state mt-xl">
            <div className="empty-icon">🛡️</div>
            <h3>System Secure</h3>
            <p>No {showResolved ? '' : 'unresolved'} alerts at this time.</p>
          </div>
        ) : (
          alerts.map(a => (
            <div key={a.alert_id} className={`alert-card flex justify-between items-center ${a.resolved ? 'resolved' : 'unresolved'}`}>
              <div>
                <div className="flex items-center gap-sm mb-2">
                  <div className={`badge badge-${a.resolved ? 'unknown' : 'lying_down'}`}>
                    {a.resolved ? 'RESOLVED' : 'CRITICAL'}
                  </div>
                  <div className="font-mono text-sm text-muted">
                    {new Date(a.timestamp).toLocaleString()}
                  </div>
                </div>
                <div className="font-bold text-lg mb-1">{a.reason}</div>
                <div className="text-muted text-sm">Person: <span className="font-bold text-primary">{a.name}</span> (ID: #{a.aruco_id})</div>
                
                {a.resolved && a.resolved_at && (
                  <div className="text-sm mt-2 text-green">
                    Resolved at: {new Date(a.resolved_at).toLocaleString()}
                  </div>
                )}
              </div>
              
              <div className="flex gap-sm shrink-0">
                {!a.resolved && (
                  <button className="btn btn-success" onClick={() => handleResolve(a.alert_id)}>
                    ✓ Mark Resolved
                  </button>
                )}
                <button className="btn btn-ghost" onClick={() => handleDelete(a.alert_id)}>
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
