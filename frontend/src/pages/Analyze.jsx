import { useState, useRef, useCallback } from 'react'

const ACTIVITY_COLORS = {
  standing: '#10b981',
  sitting: '#3b82f6',
  walking: '#f59e0b',
  raising_hand: '#8b5cf6',
  lying_down: '#ef4444',
  unknown: '#475569',
  none: '#475569',
}

const ACTIVITY_EMOJI = {
  standing: '🧍',
  sitting: '🪑',
  walking: '🚶',
  raising_hand: '🙋',
  lying_down: '🛌',
  unknown: '❓',
  none: '❓',
}

async function analyzeFile(file, type) {
  const formData = new FormData()
  formData.append('file', file)
  const endpoint = type === 'image' ? '/api/analyze/image/' : '/api/analyze/video/'
  const res = await fetch(endpoint, { method: 'POST', body: formData })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`)
  return json
}

export default function Analyze() {
  const [mode, setMode] = useState('image') // 'image' | 'video'
  const [dragOver, setDragOver] = useState(false)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const inputRef = useRef(null)

  const acceptMap = {
    image: 'image/jpeg,image/png,image/bmp,image/webp',
    video: 'video/mp4,video/avi,video/quicktime,video/x-matroska,video/webm',
  }

  const handleFile = useCallback((f) => {
    if (!f) return
    setFile(f)
    setResult(null)
    setError(null)
    // local preview
    const url = URL.createObjectURL(f)
    setPreview(url)
  }, [])

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }

  const onInputChange = (e) => {
    const f = e.target.files[0]
    if (f) handleFile(f)
  }

  const handleAnalyze = async () => {
    if (!file) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const data = await analyzeFile(file, mode)
      setResult(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setFile(null)
    setPreview(null)
    setResult(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const switchMode = (m) => {
    setMode(m)
    handleReset()
  }

  return (
    <div className="analyze-page">
      {/* ── Mode Toggle ── */}
      <div className="analyze-header">
        <div>
          <h2 className="analyze-title">🔍 Activity Analyzer</h2>
          <p className="analyze-subtitle">Upload a photo or video to detect human activities using YOLOv8 Pose</p>
        </div>
        <div className="mode-toggle">
          <button
            id="mode-image"
            className={`mode-btn ${mode === 'image' ? 'active' : ''}`}
            onClick={() => switchMode('image')}
          >
            🖼️ Photo
          </button>
          <button
            id="mode-video"
            className={`mode-btn ${mode === 'video' ? 'active' : ''}`}
            onClick={() => switchMode('video')}
          >
            🎬 Video
          </button>
        </div>
      </div>

      <div className="analyze-grid">
        {/* ── Upload Panel ── */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-icon" />
            <h3>Upload {mode === 'image' ? 'Photo' : 'Video'}</h3>
          </div>
          <div className="panel-body">
            {/* Drop zone */}
            <div
              id="drop-zone"
              className={`drop-zone ${dragOver ? 'drag-over' : ''} ${file ? 'has-file' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => !file && inputRef.current?.click()}
            >
              <input
                ref={inputRef}
                type="file"
                accept={acceptMap[mode]}
                style={{ display: 'none' }}
                onChange={onInputChange}
              />
              {file ? (
                <div className="drop-zone-content">
                  {mode === 'image' && preview ? (
                    <img src={preview} alt="preview" className="upload-preview-img" />
                  ) : mode === 'video' && preview ? (
                    <video src={preview} className="upload-preview-img" controls muted />
                  ) : null}
                  <div className="upload-file-name">{file.name}</div>
                  <div className="upload-file-size">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
                </div>
              ) : (
                <div className="drop-zone-empty">
                  <div className="drop-icon">{mode === 'image' ? '🖼️' : '🎬'}</div>
                  <div className="drop-label">
                    Drag & drop a {mode === 'image' ? 'photo' : 'video'} here
                  </div>
                  <div className="drop-hint">or click to browse</div>
                  <div className="drop-formats">
                    {mode === 'image'
                      ? 'Supports: JPG, PNG, BMP, WEBP'
                      : 'Supports: MP4, AVI, MOV, MKV, WEBM'}
                  </div>
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="analyze-actions">
              {file && (
                <button id="btn-reset" className="btn btn-ghost" onClick={handleReset}>
                  ✕ Clear
                </button>
              )}
              <button
                id="btn-analyze"
                className={`btn btn-primary analyze-btn ${loading ? 'loading' : ''}`}
                onClick={handleAnalyze}
                disabled={!file || loading}
              >
                {loading ? (
                  <>
                    <span className="spinner-sm" />
                    Analyzing…
                  </>
                ) : (
                  <>🔍 Analyze {mode === 'image' ? 'Photo' : 'Video'}</>
                )}
              </button>
            </div>

            {error && (
              <div className="analyze-error">
                <span>⚠️</span> {error}
              </div>
            )}
          </div>
        </div>

        {/* ── Results Panel ── */}
        <div className="panel">
          <div className="panel-header justify-between">
            <div className="flex items-center gap-sm">
              <div className="panel-icon" />
              <h3>Results</h3>
            </div>
            {result && (
              <div className="badge badge-standing">
                {result.persons_detected ?? result.frames_analyzed} {result.type === 'image' ? 'persons' : 'frames analyzed'}
              </div>
            )}
          </div>
          <div className="panel-body">
            {!result && !loading && (
              <div className="empty-state" style={{ padding: '60px 20px' }}>
                <div className="empty-icon">🤖</div>
                <p>Upload a file and click <strong>Analyze</strong> to see activity results.</p>
              </div>
            )}

            {loading && (
              <div className="empty-state" style={{ padding: '60px 20px' }}>
                <div className="spinner" style={{ width: 48, height: 48 }} />
                <p style={{ marginTop: 16 }}>Running YOLOv8 pose estimation…</p>
              </div>
            )}

            {result && result.type === 'image' && (
              <ImageResult result={result} />
            )}

            {result && result.type === 'video' && (
              <VideoResult result={result} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── Image result component ── */
function ImageResult({ result }) {
  return (
    <div className="result-container">
      {/* Annotated image */}
      {result.annotated_image && (
        <div className="result-image-wrap">
          <img src={result.annotated_image} alt="Annotated" className="result-image" />
          <a
            href={result.annotated_image}
            download="analyzed_result.jpg"
            className="btn btn-sm btn-ghost download-btn"
          >
            ⬇️ Download
          </a>
        </div>
      )}

      {/* Stats */}
      <div className="result-stats">
        <div className="stat-card" style={{ padding: '12px' }}>
          <div className="stat-value">{result.persons_detected}</div>
          <div className="stat-label">Persons Detected</div>
        </div>
      </div>

      {/* Per-person breakdown */}
      {result.persons.length > 0 ? (
        <div className="detections-list">
          {result.persons.map((p) => (
            <div key={p.person_id} className={`detection-card ${p.activity === 'lying_down' ? 'fall' : ''}`}>
              <div className="flex justify-between items-start">
                <div>
                  <div className="detection-name">
                    {ACTIVITY_EMOJI[p.activity] || '👤'} Person {p.person_id}
                  </div>
                </div>
                <div
                  className="badge"
                  style={{ backgroundColor: ACTIVITY_COLORS[p.activity] + '33', color: ACTIVITY_COLORS[p.activity], border: `1px solid ${ACTIVITY_COLORS[p.activity]}` }}
                >
                  {p.activity.replace(/_/g, ' ')}
                </div>
              </div>
              <div className="mt-sm">
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Confidence</span>
                  <span className="font-mono">{(p.confidence * 100).toFixed(0)}%</span>
                </div>
                <div className="conf-bar">
                  <div
                    className="conf-fill"
                    style={{ width: `${p.confidence * 100}%`, backgroundColor: ACTIVITY_COLORS[p.activity] }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state" style={{ padding: '30px 20px' }}>
          <div className="empty-icon">🔎</div>
          <p>No persons detected in this image.</p>
        </div>
      )}
    </div>
  )
}

/* ── Video result component ── */
function VideoResult({ result }) {
  const totalDetections = Object.values(result.activity_counts).reduce((a, b) => a + b, 0)
  const dominantColor = ACTIVITY_COLORS[result.dominant_activity] || ACTIVITY_COLORS.unknown

  return (
    <div className="result-container">
      {/* Preview frame */}
      {result.preview_image && (
        <div className="result-image-wrap">
          <img src={result.preview_image} alt="Video Preview" className="result-image" />
          <div className="video-preview-badge">📹 Sample Frame</div>
        </div>
      )}

      {/* Video stats */}
      <div className="result-stats">
        <div className="stat-card" style={{ padding: '12px' }}>
          <div className="stat-value">{result.duration_sec}s</div>
          <div className="stat-label">Duration</div>
        </div>
        <div className="stat-card" style={{ padding: '12px' }}>
          <div className="stat-value">{result.fps}</div>
          <div className="stat-label">FPS</div>
        </div>
        <div className="stat-card" style={{ padding: '12px' }}>
          <div className="stat-value">{result.frames_analyzed}</div>
          <div className="stat-label">Frames Analyzed</div>
        </div>
      </div>

      {/* Dominant activity */}
      <div className="dominant-activity-card" style={{ borderColor: dominantColor }}>
        <div className="dominant-label">Dominant Activity</div>
        <div className="dominant-value" style={{ color: dominantColor }}>
          {ACTIVITY_EMOJI[result.dominant_activity] || '❓'}{' '}
          {result.dominant_activity.replace(/_/g, ' ')}
        </div>
      </div>

      {/* Activity breakdown */}
      {Object.keys(result.activity_counts).length > 0 && (
        <div className="card" style={{ padding: '12px' }}>
          <h4 className="text-sm text-muted mb-2 uppercase tracking-wide">Activity Breakdown</h4>
          {Object.entries(result.activity_counts).map(([act, count]) => (
            <div key={act} className="activity-bar-row">
              <div className="activity-bar-label">
                <span>{ACTIVITY_EMOJI[act]} {act.replace(/_/g, ' ')}</span>
                <span className="font-mono text-sm">{count}</span>
              </div>
              <div className="conf-bar">
                <div
                  className="conf-fill"
                  style={{
                    width: `${(count / totalDetections) * 100}%`,
                    backgroundColor: ACTIVITY_COLORS[act],
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Frame timeline */}
      {result.frame_results.length > 0 && (
        <div className="card" style={{ padding: '12px' }}>
          <h4 className="text-sm text-muted mb-2 uppercase tracking-wide">Frame Timeline</h4>
          <div className="timeline-grid">
            {result.frame_results.filter(f => f.persons_detected > 0).slice(0, 20).map((f) => (
              <div
                key={f.frame_index}
                className="timeline-cell"
                title={`${f.timestamp_sec}s: ${f.activities.join(', ') || 'none'}`}
                style={{ backgroundColor: ACTIVITY_COLORS[f.activities[0]] || '#2a3441' }}
              >
                <span className="timeline-time">{f.timestamp_sec}s</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
