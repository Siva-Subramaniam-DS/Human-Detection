import { useState, useEffect, useRef, useCallback } from 'react'

/**
 * useWebSocket — auto-reconnecting WebSocket hook with exponential back-off.
 * Returns { data, connected, error }
 */
export default function useWebSocket(url) {
  const [data, setData] = useState(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState(null)

  const wsRef = useRef(null)
  const reconnectTimeout = useRef(null)
  const mountedRef = useRef(true)
  const intentionalClose = useRef(false)   // true when WE close, skip reconnect
  const retryCount = useRef(0)

  const connect = useCallback(() => {
    if (!mountedRef.current) return

    try {
      intentionalClose.current = false
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) {
          // Mounted was flipped before the handshake completed → close cleanly
          intentionalClose.current = true
          ws.close()
          return
        }
        retryCount.current = 0
        setConnected(true)
        setError(null)

        // Keep-alive ping every 25 s
        ws._pingInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }))
          }
        }, 25000)
      }

      ws.onmessage = (event) => {
        if (!mountedRef.current) return
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === 'pong') return
          setData(msg)
        } catch (e) {
          console.warn('WS parse error:', e)
        }
      }

      ws.onerror = () => {
        // onerror always fires before onclose; just mark it — onclose does the retry
        if (mountedRef.current) {
          setError('WebSocket connection failed — retrying…')
        }
      }

      ws.onclose = () => {
        clearInterval(ws._pingInterval)
        if (!mountedRef.current || intentionalClose.current) return

        setConnected(false)

        // Exponential back-off: 1s, 2s, 4s, 8s, capped at 10s
        const delay = Math.min(1000 * 2 ** retryCount.current, 10000)
        retryCount.current += 1
        reconnectTimeout.current = setTimeout(connect, delay)
      }
    } catch (e) {
      if (mountedRef.current) setError(e.message)
      const delay = Math.min(1000 * 2 ** retryCount.current, 10000)
      retryCount.current += 1
      reconnectTimeout.current = setTimeout(connect, delay)
    }
  }, [url])

  useEffect(() => {
    mountedRef.current = true
    retryCount.current = 0
    connect()

    return () => {
      mountedRef.current = false
      intentionalClose.current = true
      clearTimeout(reconnectTimeout.current)
      if (wsRef.current) {
        wsRef.current.onclose = null   // prevent the close handler firing during teardown
        wsRef.current.onerror = null
        wsRef.current.close()
      }
    }
  }, [connect])

  return { data, connected, error }
}
