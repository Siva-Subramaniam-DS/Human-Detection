async function updateDashboard() {
    try {
        const response = await fetch('http://localhost:8000/dashboard-data');
        const data = await response.json();

        // Update counts
        document.getElementById('access-count').textContent = data.recent_logs.length + 120; // Simulated historical data
        document.getElementById('alert-count').textContent = data.active_alerts.length;

        // Update Logs
        const logList = document.getElementById('log-list');
        logList.innerHTML = data.recent_logs.map(log => `
            <div class="log-item">
                <span>[${log.method}] ${log.user_id || 'UNKNOWN'}</span>
                <span style="color: ${log.status ? '#00ff88' : '#ff4444'}">
                    ${log.status ? 'GRANTED' : 'DENIED'}
                </span>
            </div>
        `).join('') || '<p style="opacity:0.5; text-align:center">Waiting for activity...</p>';

        // Update Alerts
        const alertList = document.getElementById('alert-list');
        alertList.innerHTML = data.active_alerts.map(alert => `
            <div class="alert-item">
                <div style="font-weight: bold; margin-bottom: 5px;">${alert.type}</div>
                <div style="font-size: 0.8rem; opacity: 0.8;">Location: ${alert.location}</div>
                <div style="font-size: 0.8rem; margin-top: 5px; color: #ff3e3e">Severity: ${alert.severity}</div>
            </div>
        `).join('') || '<p style="opacity:0.5; text-align:center">No active threats detected.</p>';

    } catch (error) {
        console.log("Waiting for backend connection...");
    }
}

// Initial update
updateDashboard();

// Poll every 5 seconds
setInterval(updateDashboard, 5000);
