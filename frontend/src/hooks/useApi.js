/**
 * Shared API utilities
 */
const BASE = '/api'

export async function fetchPersons() {
  const res = await fetch(`${BASE}/persons/`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function registerPerson(formData) {
  const res = await fetch(`${BASE}/persons/register/`, {
    method: 'POST',
    body: formData,
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`)
  return json
}

export async function deletePerson(arucoId) {
  const res = await fetch(`${BASE}/persons/${arucoId}/delete/`, { method: 'DELETE' })
  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new Error(json.error || `HTTP ${res.status}`)
  }
  return res.json()
}

export async function fetchLogs(params = {}) {
  const qs = new URLSearchParams(Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
  )).toString()
  const res = await fetch(`${BASE}/logs/${qs ? '?' + qs : ''}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function fetchAlerts(resolved = false) {
  const q = resolved ? 'all' : 'false'
  const res = await fetch(`${BASE}/alerts/?resolved=${q}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function resolveAlert(alertId) {
  const res = await fetch(`${BASE}/alerts/${alertId}/resolve/`, { method: 'PATCH' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function deleteAlert(alertId) {
  const res = await fetch(`${BASE}/alerts/${alertId}/delete/`, { method: 'DELETE' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export function getArucoImageUrl(id) {
  return `/api/aruco/${id}/image/`
}

export function mjpegStreamUrl() {
  return '/api/stream/mjpeg/'
}
