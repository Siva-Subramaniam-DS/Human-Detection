import { useState, useEffect } from 'react'
import { fetchPersons, registerPerson, deletePerson, getArucoImageUrl } from '../hooks/useApi'

export default function Persons() {
  const [persons, setPersons] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Form state
  const [formData, setFormData] = useState({
    aruco_id: '',
    name: '',
    role: 'worker',
  })
  const [photoFile, setPhotoFile] = useState(null)

  const loadPersons = async () => {
    try {
      const data = await fetchPersons()
      setPersons(data.persons || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPersons()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    
    const fd = new FormData()
    fd.append('aruco_id', formData.aruco_id)
    fd.append('name', formData.name)
    fd.append('role', formData.role)
    if (photoFile) fd.append('photo', photoFile)

    try {
      await registerPerson(fd)
      setShowModal(false)
      setFormData({ aruco_id: '', name: '', role: 'worker' })
      setPhotoFile(null)
      loadPersons()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm(`Delete person with ArUco ID ${id}?`)) return
    try {
      await deletePerson(id)
      setPersons(prev => prev.filter(p => p.aruco_id !== id))
    } catch (e) {
      alert('Failed to delete: ' + e.message)
    }
  }

  const handlePrintAruco = (id) => {
    const url = getArucoImageUrl(id)
    const link = document.createElement('a')
    link.href = url
    link.download = `aruco_${id}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="flex-col" style={{ height: '100%' }}>
      <header className="page-header">
        <div>
          <h1>Registered Persons</h1>
          <div className="subtitle">Manage system users and ArUco markers</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          + Register Person
        </button>
      </header>

      <div className="panel-body">
        {loading ? (
          <div className="flex justify-center p-xl"><div className="spinner" /></div>
        ) : persons.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">👥</div>
            <h3>No persons registered</h3>
            <p>Register a person and assign them an ArUco ID to start tracking.</p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>ArUco ID</th>
                  <th>Photo</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Registered At</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {persons.map(p => (
                  <tr key={p.aruco_id}>
                    <td className="font-mono">#{p.aruco_id}</td>
                    <td>
                      {p.photo ? (
                        <img src={`/media/photos/${p.photo}`} alt={p.name} style={{ width: 32, height: 32, borderRadius: 16, objectFit: 'cover' }} />
                      ) : (
                        <div style={{ width: 32, height: 32, borderRadius: 16, background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>👤</div>
                      )}
                    </td>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td><span className={`badge badge-${p.role}`}>{p.role}</span></td>
                    <td>{new Date(p.registered_at).toLocaleString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button onClick={() => handlePrintAruco(p.aruco_id)} className="btn btn-sm btn-ghost mr-2">Print Marker</button>
                      <button onClick={() => handleDelete(p.aruco_id)} className="btn btn-sm btn-danger">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <h2 className="modal-title">Register New Person</h2>
            {error && <div className="alert-banner mb-md">{error}</div>}
            
            <form onSubmit={handleSubmit} className="form-grid">
              <div className="input-group">
                <label className="input-label">Name</label>
                <input 
                  type="text" 
                  className="input" 
                  required
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  placeholder="e.g. John Doe"
                />
              </div>
              
              <div className="input-group">
                <label className="input-label">ArUco ID</label>
                <input 
                  type="number" 
                  className="input" 
                  min="0" max="49"
                  required
                  value={formData.aruco_id}
                  onChange={e => setFormData({...formData, aruco_id: e.target.value})}
                  placeholder="0 - 49"
                />
              </div>

              <div className="input-group form-full">
                <label className="input-label">Role</label>
                <select 
                  className="input" 
                  value={formData.role}
                  onChange={e => setFormData({...formData, role: e.target.value})}
                >
                  <option value="worker">Worker</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="visitor">Visitor</option>
                  <option value="security">Security</option>
                </select>
              </div>

              <div className="input-group form-full">
                <label className="input-label">Photo (Optional)</label>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={e => setPhotoFile(e.target.files[0])}
                  className="file-upload"
                />
              </div>

              <div className="form-full modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Register'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
