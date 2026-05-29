import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Dashboard from './pages/Dashboard'
import Persons from './pages/Persons'
import Logs from './pages/Logs'
import AlertsPage from './pages/Alerts'
import Analyze from './pages/Analyze'
import useWebSocket from './hooks/useWebSocket'

export default function App() {
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${wsProtocol}//${window.location.host}/ws/monitor/`;
  const { data: wsData, connected, error: wsError } = useWebSocket(wsUrl)
  const unresolvedAlerts = wsData?.unresolved_alerts ?? 0

  return (
    <BrowserRouter>
      <div className="app-shell">
        <header className="topbar">
          <NavLink to="/dashboard" className="topbar-logo">
            <span>⬡</span>
            <span>HAMS</span>
            <div className="logo-dot" />
          </NavLink>

          <nav className="topbar-nav">
            <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              🎥 Dashboard
            </NavLink>
            <NavLink to="/persons" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              👥 Persons
            </NavLink>
            <NavLink to="/logs" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              📋 Logs
            </NavLink>
            <NavLink to="/alerts" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              🚨 Alerts
              {unresolvedAlerts > 0 && (
                <span className="nav-badge">{unresolvedAlerts}</span>
              )}
            </NavLink>
            <NavLink to="/analyze" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              🔍 Analyze
            </NavLink>
          </nav>

          <div className="topbar-right">
            <div className="status-pill" title={wsError || ''}>
              <div className={`status-dot ${connected ? 'online' : 'offline'}`} />
              <span>{connected ? 'Connected' : 'Connecting…'}</span>
            </div>
            {wsData && (
              <div className="fps-badge">{wsData.fps} FPS</div>
            )}
          </div>
        </header>

        <main className="page-content">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard wsData={wsData} />} />
            <Route path="/persons" element={<Persons />} />
            <Route path="/logs" element={<Logs />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/analyze" element={<Analyze />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
