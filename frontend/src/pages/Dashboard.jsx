import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { mjpegStreamUrl, fetchAlerts, resolveAlert } from '../hooks/useApi'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts'

export default function Dashboard({ wsData }) {
  const [alerts, setAlerts] = useState([])
  const detections = wsData?.detections || []
  const fps = wsData?.fps || 0

  // Load last 5 alerts for the right panel
  useEffect(() => {
    fetchAlerts().then(data => setAlerts(data.alerts?.slice(0, 5) || [])).catch(console.error)
  }, [wsData?.unresolved_alerts]) // refresh when count changes

  const handleResolve = async (id) => {
    try {
      await resolveAlert(id)
      setAlerts(prev => prev.filter(a => a.alert_id !== id))
    } catch (e) {
      console.error(e)
    }
  }

  // Activity chart data
  const chartData = useMemo(() => {
    const counts = { standing: 0, sitting: 0, walking: 0, raising_hand: 0, lying_down: 0, unknown: 0 }
    detections.forEach(d => {
      if (counts[d.activity] !== undefined) counts[d.activity]++
      else counts.unknown++
    })
    return Object.entries(counts)
      .filter(([_, count]) => count > 0)
      .map(([name, value]) => ({ name, value }))
  }, [detections])

  const COLORS = {
    standing: '#10b981', sitting: '#3b82f6', walking: '#f59e0b',
    raising_hand: '#8b5cf6', lying_down: '#ef4444', unknown: '#475569'
  }

  return (
    <div className="dashboard-grid">
      {/* ── Left Panel: Camera Feed ── */}
      <div className="panel" style={{ gridColumn: '1 / span 1' }}>
        <div className="panel-header justify-between">
          <div className="flex items-center gap-sm">
            <div className="panel-icon" />
            <h3>Live Camera</h3>
          </div>
          <div className="badge badge-unknown">MJPEG</div>
        </div>
        <div className="panel-body" style={{ padding: 0 }}>
          <div className="camera-container">
            {wsData ? (
              <img 
                src={mjpegStreamUrl()} 
                alt="Live Feed" 
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : (
              <div className="camera-no-feed">
                <div className="spinner" />
                <p>Waiting for video stream...</p>
              </div>
            )}
            
            {/* Fall Alert Banner */}
            {wsData?.unresolved_alerts > 0 && (
              <div className="absolute top-0 left-0 right-0 z-10 m-2">
                <div className="alert-banner" style={{ margin: '8px', position: 'absolute', top: 0, left: 0, right: 0 }}>
                  ⚠️ {wsData.unresolved_alerts} Unresolved Alerts
                  <Link to="/alerts" className="btn btn-sm btn-danger ml-auto">View</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Center Panel: Live Detections ── */}
      <div className="panel" style={{ gridColumn: '2 / span 1' }}>
        <div className="panel-header justify-between">
          <div className="flex items-center gap-sm">
            <div className="panel-icon" />
            <h3>Live Detections</h3>
          </div>
          <div className="badge badge-standing">{detections.length} Total</div>
        </div>
        <div className="panel-body">
          {detections.length === 0 ? (
            <div className="empty-state" style={{ padding: '40px 20px' }}>
              <div className="empty-icon">👀</div>
              <p>No persons detected in frame.</p>
            </div>
          ) : (
            <div className="detections-list">
              {detections.map(d => (
                <div key={d.aruco_id} className={`detection-card ${d.activity === 'lying_down' ? 'fall' : ''}`}>
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="detection-name">{d.name}</div>
                      <div className="detection-meta">
                        <span className="detection-id">#{d.aruco_id}</span>
                        <span className="text-sm text-muted">{d.role}</span>
                      </div>
                    </div>
                    <div className={`badge badge-${d.activity}`}>
                      {d.activity.replace('_', ' ')}
                    </div>
                  </div>
                  
                  <div className="mt-sm">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">Confidence</span>
                      <span className="font-mono">{(d.confidence * 100).toFixed(0)}%</span>
                    </div>
                    <div className="conf-bar">
                      <div 
                        className="conf-fill" 
                        style={{ 
                          width: `${d.confidence * 100}%`, 
                          backgroundColor: COLORS[d.activity] || COLORS.unknown 
                        }} 
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Right Panel: Stats & Alerts ── */}
      <div className="panel" style={{ gridColumn: '3 / span 1' }}>
        <div className="panel-header">
          <div className="panel-icon" />
          <h3>System Overview</h3>
        </div>
        <div className="panel-body flex-col gap-md">
          
          <div className="flex gap-sm">
            <div className="stat-card flex-1" style={{ padding: '12px' }}>
              <div>
                <div className="stat-value">{detections.length}</div>
                <div className="stat-label">People Active</div>
              </div>
            </div>
            <div className="stat-card flex-1" style={{ padding: '12px' }}>
              <div>
                <div className="stat-value text-green">{fps}</div>
                <div className="stat-label">System FPS</div>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '10px' }}>
            <h4 className="text-sm text-muted mb-2 uppercase tracking-wide">Activity Breakdown</h4>
            {/* Use display:block + minWidth:0 so Recharts ResponsiveContainer
                can measure real pixel dimensions — flex children can collapse to -1 */}
            <div style={{ display: 'block', width: '100%', minWidth: 0, height: 160 }}>
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={60}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[entry.name] || COLORS.unknown} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      contentStyle={{ background: '#161f2e', border: '1px solid #2a3441', borderRadius: '8px' }}
                      itemStyle={{ color: '#e2e8f0' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-muted text-sm">
                  No data
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-sm">
              <h4 className="text-sm text-muted uppercase tracking-wide">Recent Alerts</h4>
              <Link to="/alerts" className="text-sm text-blue" style={{ textDecoration: 'none' }}>View All</Link>
            </div>
            <div className="flex-col gap-sm">
              {alerts.length === 0 ? (
                <div className="text-muted text-sm text-center p-4 border border-dashed rounded-md border-gray-800">
                  No active alerts
                </div>
              ) : (
                alerts.map(a => (
                  <div key={a.alert_id} className="alert-card unresolved" style={{ padding: '10px' }}>
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-bold text-sm">{a.name}</div>
                        <div className="text-xs text-red mt-1">{a.reason}</div>
                      </div>
                      <button 
                        onClick={() => handleResolve(a.alert_id)}
                        className="btn btn-sm btn-ghost"
                        style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>

    </div>
  )
}
