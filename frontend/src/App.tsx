import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Background, Controls, MiniMap, ReactFlow, addEdge,
  useEdgesState, useNodesState, type Edge, type Node, type Connection
} from '@xyflow/react'
import { Mic, MicOff, Download, Network, LoaderCircle, Trash2 } from 'lucide-react'

// In production the API is served from the same origin under /api (Vercel Services).
const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:8000' : '')

type SpeechRecognitionResult = { [index: number]: { transcript: string }; isFinal: boolean }
type SpeechRecognitionEvent = { resultIndex: number; results: ArrayLike<SpeechRecognitionResult> }
type SpeechRecognitionLike = {
  continuous: boolean; interimResults: boolean; lang: string
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void; stop: () => void
}
declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
}

type DiagramPayload = {
  nodes: { id: string; label: string; kind: string }[]
  edges: { id: string; source: string; target: string; label?: string }[]
}

const kindColors: Record<string, string> = {
  service: '#6ea8fe', database: '#b69cff', queue: '#f4b86a',
  cache: '#70d6b2', user: '#f59bb2', external: '#9aa8bd', other: '#9aa8bd'
}

export default function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [listening, setListening] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('Ready when you are')
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const transcriptRef = useRef('')
  const sentRef = useRef('')
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => { transcriptRef.current = transcript }, [transcript])

  const buildDiagram = useCallback(async (text: string) => {
    const clean = text.trim()
    if (clean.length < 12 || clean === sentRef.current) return
    sentRef.current = clean
    setBusy(true)
    setStatus('Thinking through the conversation…')
    try {
      const response = await fetch(`${API_URL}/api/diagram`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: clean })
      })
      if (!response.ok) throw new Error((await response.json()).detail || 'API request failed')
      const data: DiagramPayload = await response.json()
      const nextNodes: Node[] = data.nodes.map((n, i) => ({
        id: n.id,
        position: { x: 100 + (i % 3) * 240, y: 90 + Math.floor(i / 3) * 150 },
        data: { label: <div className="node-content"><span className="node-kind" style={{ color: kindColors[n.kind] || kindColors.other }}>{n.kind}</span><strong>{n.label}</strong></div> },
        style: { background: '#151e33', border: `1px solid ${kindColors[n.kind] || kindColors.other}`, color: '#f4f7ff', borderRadius: 12, padding: 14, minWidth: 150, boxShadow: '0 8px 28px #0004' }
      }))
      const nextEdges: Edge[] = data.edges.map(e => ({
        id: e.id, source: e.source, target: e.target, label: e.label,
        animated: true, style: { stroke: '#8294b8', strokeWidth: 1.7 },
        labelStyle: { fill: '#b9c5dc', fontSize: 11 },
        labelBgStyle: { fill: '#10182a' }
      }))
      setNodes(nextNodes)
      setEdges(nextEdges)
      setStatus(`${nextNodes.length} components · ${nextEdges.length} connections`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Something went wrong')
      sentRef.current = ''
    } finally {
      setBusy(false)
    }
  }, [setEdges, setNodes])

  const scheduleUpdate = useCallback((value: string) => {
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => buildDiagram(value), 1800)
  }, [buildDiagram])

  const startListening = () => {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Speech) {
      setStatus('Speech recognition is not supported here. Try Chrome or Edge.')
      return
    }
    const rec = new Speech()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    rec.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const part = event.results[i][0].transcript
        if (event.results[i].isFinal) finalText += part + ' '
        else interimText += part
      }
      if (finalText) {
        const updated = `${transcriptRef.current} ${finalText}`.trim()
        transcriptRef.current = updated
        setTranscript(updated)
        scheduleUpdate(updated)
      }
      setInterim(interimText)
    }
    rec.onerror = (event) => setStatus(`Microphone: ${event.error}`)
    rec.onend = () => setListening(false)
    recognition.current = rec
    try {
      rec.start()
      setListening(true)
      setStatus('Listening… explain your system')
    } catch {
      setStatus('Could not start microphone. Check browser permissions.')
    }
  }

  const stopListening = () => {
    recognition.current?.stop()
    setListening(false)
    setInterim('')
    if (transcriptRef.current.trim()) buildDiagram(transcriptRef.current)
    setStatus('Stopped listening')
  }

  const clearAll = () => {
    stopListening()
    setTranscript('')
    transcriptRef.current = ''
    sentRef.current = ''
    setNodes([])
    setEdges([])
    setStatus('Canvas cleared')
  }

  const exportJson = () => {
    const payload = {
      nodes: nodes.map(n => ({ id: n.id, label: String((n.data as { label: string }).label), position: n.position })),
      edges: edges.map(e => ({ id: e.id, source: e.source, target: e.target, label: e.label }))
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'talk2diagram.json'; a.click()
    URL.revokeObjectURL(url)
  }

  const onConnect = useCallback((connection: Connection) => setEdges(eds => addEdge(connection, eds)), [setEdges])

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand"><div className="brand-icon"><Network size={19}/></div><div><h1>Talk2Diagram</h1><p>Think out loud. See the system take shape.</p></div></div>
        <div className="top-actions">
          <span className="status">{busy && <LoaderCircle className="spin" size={14}/ >}{status}</span>
          <button className="secondary" onClick={clearAll}><Trash2 size={15}/> Clear</button>
          <button className="secondary" onClick={exportJson} disabled={!nodes.length}><Download size={15}/> Export JSON</button>
        </div>
      </header>

      <section className="workspace">
        <aside className="sidebar">
          <div className="section-heading"><span>LIVE SESSION</span><span className={listening ? 'live-dot active' : 'live-dot'} /></div>
          <button className={listening ? 'listen-button listening' : 'listen-button'} onClick={listening ? stopListening : startListening}>
            {listening ? <MicOff size={18}/> : <Mic size={18}/>}
            {listening ? 'Stop listening' : 'Start listening'}
          </button>
          <p className="hint">Speak naturally. Pause briefly after explaining a component or connection. The diagram updates automatically.</p>
          <div className="transcript-heading"><strong>Transcript</strong><span>{transcript.trim() ? `${transcript.trim().split(/\\s+/).length} words` : 'Waiting for speech'}</span></div>
          <div className="transcript-box">
            {transcript || <span className="placeholder">Your words will appear here…</span>}
            {interim && <span className="interim"> {interim}</span>}
          </div>
          <div className="sidebar-foot">Tip: Say “actually…” to correct something you mentioned earlier.</div>
        </aside>

        <section className="canvas-wrap">
          <div className="canvas-label"><span>YOUR DIAGRAM</span><span>Drag nodes · Connect components</span></div>
          <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} fitView>
            <Background color="#293650" gap={22} />
            <Controls />
            <MiniMap nodeColor={n => String(n.style?.borderColor || '#6ea8fe')} maskColor="#0b1020cc" />
          </ReactFlow>
          {!nodes.length && <div className="empty-state"><div className="empty-icon"><Network size={28}/></div><h2>Your canvas is ready</h2><p>Start talking about an architecture, workflow or system. Your diagram will appear here.</p></div>}
        </section>
      </section>
      <footer><span>Talk2Diagram MVP</span><span>Audio is not stored by this app · Use Chrome or Edge for speech input</span></footer>
    </main>
  )
}
