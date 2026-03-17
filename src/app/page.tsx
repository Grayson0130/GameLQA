'use client'

import { useState, useRef, useCallback } from 'react'
import Papa from 'papaparse'
import { ModelConfig, DEFAULT_CONFIG, LQAReport, FrameResult, LQAIssue, Severity, SEV_META } from '@/lib/types'
import { ModelPanel } from '@/components/ModelPanel'

interface FrameFile { index: number; name: string; base64: string; mimeType: string; previewUrl: string; timestamp?: string }

// ── Sev Badge ─────────────────────────────────────────────────────────────────
function SevBadge({ severity }: { severity: Severity }) {
  const m = SEV_META[severity]
  return (
    <span style={{ fontSize:10, fontWeight:600, letterSpacing:'0.06em', textTransform:'uppercase', padding:'3px 9px', borderRadius:20, background:m.bg, color:m.color, border:`1px solid ${m.color}30`, whiteSpace:'nowrap' }}>
      {m.label}
    </span>
  )
}

// ── Issue Row ─────────────────────────────────────────────────────────────────
function IssueRow({ issue }: { issue: LQAIssue }) {
  return (
    <div style={{ padding:'10px 16px', borderBottom:'1px solid var(--border)', display:'grid', gridTemplateColumns:'8px 1fr auto', gap:12, alignItems:'start' }}>
      <div style={{ width:8, height:8, borderRadius:'50%', background:SEV_META[issue.severity].color, marginTop:5, flexShrink:0 }} />
      <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
        <div style={{ fontSize:10, fontWeight:600, letterSpacing:'0.08em', textTransform:'uppercase', color:'var(--ink3)' }}>{issue.category}</div>
        <div style={{ fontSize:13, color:'var(--ink)', lineHeight:1.6 }}>{issue.description}</div>
        {issue.sourceText && (
          <div style={{ fontFamily:'monospace', fontSize:11, color:SEV_META[issue.severity].color, background:SEV_META[issue.severity].bg, padding:'3px 8px', borderRadius:5, display:'inline-block', maxWidth:'100%', overflow:'hidden', textOverflow:'ellipsis' }}>
            "{issue.sourceText}"
          </div>
        )}
        {issue.suggestion && (
          <div style={{ fontSize:12, color:'var(--accent)', marginTop:2 }}>→ {issue.suggestion}</div>
        )}
      </div>
      <SevBadge severity={issue.severity} />
    </div>
  )
}

// ── Frame Card ────────────────────────────────────────────────────────────────
function FrameCard({ result, previewUrl }: { result: FrameResult; previewUrl: string }) {
  const [open, setOpen] = useState(true)
  const crit = result.issues.filter(i => i.severity==='critical').length
  const maj  = result.issues.filter(i => i.severity==='major').length
  const min  = result.issues.filter(i => i.severity==='minor').length
  const passColor = crit>0 ? SEV_META.critical.color : maj>0 ? SEV_META.major.color : min>0 ? SEV_META.minor.color : 'var(--green)'

  return (
    <div className="card" style={{ overflow:'hidden', borderLeft:`3px solid ${passColor}` }}>
      <div onClick={() => setOpen(o=>!o)} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 16px', cursor:'pointer', userSelect:'none' }}>
        <div style={{ width:64, height:44, borderRadius:6, overflow:'hidden', flexShrink:0, background:'var(--bg2)' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
        </div>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:13, fontWeight:500, color:'var(--ink)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', marginBottom:4 }}>
            {result.frameName}
            {result.timestamp && <span style={{ fontSize:11, color:'var(--ink3)', fontWeight:400, marginLeft:8 }}>@ {result.timestamp}</span>}
          </div>
          <div style={{ display:'flex', gap:10 }}>
            {crit>0 && <span style={{ fontSize:11, color:SEV_META.critical.color, fontWeight:500 }}>{crit} critical</span>}
            {maj >0 && <span style={{ fontSize:11, color:SEV_META.major.color,    fontWeight:500 }}>{maj} major</span>}
            {min >0 && <span style={{ fontSize:11, color:SEV_META.minor.color,    fontWeight:500 }}>{min} minor</span>}
            {result.issues.length===0 && <span style={{ fontSize:11, color:'var(--green)', fontWeight:500 }}>✓ Pass</span>}
          </div>
        </div>
        <span style={{ color:'var(--ink4)', fontSize:11, transition:'transform 0.2s', display:'inline-block', transform:open?'rotate(180deg)':'none' }}>▼</span>
      </div>

      {open && (
        <div style={{ borderTop:'1px solid var(--border)', display:'grid', gridTemplateColumns:'200px 1fr' }}>
          <div style={{ borderRight:'1px solid var(--border)', padding:12, background:'var(--bg2)' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="" style={{ width:'100%', borderRadius:6, display:'block' }} />
            <div style={{ marginTop:10, fontSize:11, color:'var(--ink2)', lineHeight:1.7 }}>{result.summary}</div>
          </div>
          <div>
            {result.issues.length===0 ? (
              <div style={{ padding:24, textAlign:'center', color:'var(--green)', fontSize:13, fontWeight:500 }}>✓ No localization issues detected</div>
            ) : (
              result.issues.map(iss => <IssueRow key={iss.id} issue={iss} />)
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Report Summary ────────────────────────────────────────────────────────────
function ReportSummary({ report, onExport }: { report: LQAReport; onExport: () => void }) {
  const passRate = Math.round((report.passCount / report.totalFrames) * 100)
  return (
    <div className="card" style={{ padding:'18px 22px', display:'flex', flexDirection:'column', gap:14 }}>
      <div style={{ display:'flex', gap:24, flexWrap:'wrap', alignItems:'flex-end' }}>
        {[
          { val: report.totalFrames, label: 'Frames',   color:'var(--ink)' },
          { val: report.passCount,   label: 'Pass',     color:'var(--green)' },
          { val: report.critical,    label: 'Critical', color:SEV_META.critical.color },
          { val: report.major,       label: 'Major',    color:SEV_META.major.color },
          { val: report.minor,       label: 'Minor',    color:SEV_META.minor.color },
          { val: report.results.reduce((a,r)=>a+r.issues.length,0), label:'Total Issues', color:'var(--ink2)' },
        ].map(s => (
          <div key={s.label} style={{ display:'flex', flexDirection:'column', gap:2 }}>
            <span style={{ fontFamily:'var(--display)', fontSize:28, fontWeight:500, color:s.color, lineHeight:1 }}>{s.val}</span>
            <span style={{ fontSize:10, fontWeight:600, letterSpacing:'0.08em', textTransform:'uppercase', color:'var(--ink3)' }}>{s.label}</span>
          </div>
        ))}
        <div style={{ marginLeft:'auto' }}>
          <button onClick={onExport} style={{ padding:'8px 16px', borderRadius:8, cursor:'pointer', fontFamily:'var(--body)', fontSize:12, fontWeight:500, border:'1px solid var(--border2)', background:'var(--surface2)', color:'var(--ink2)' }}>
            ↓ Export CSV
          </button>
        </div>
      </div>
      <div style={{ height:5, background:'var(--bg2)', borderRadius:3, overflow:'hidden' }}>
        <div style={{ height:'100%', width:`${passRate}%`, background:'var(--green)', borderRadius:3, transition:'width 0.6s ease' }} />
      </div>
      <div style={{ fontSize:11, color:'var(--ink3)' }}>{passRate}% of frames pass LQA</div>
    </div>
  )
}

// ── Video Frame Extractor ─────────────────────────────────────────────────────
async function extractVideoFrames(file: File, intervalSec: number): Promise<FrameFile[]> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.src = URL.createObjectURL(file)
    video.load()
    video.addEventListener('loadedmetadata', async () => {
      const duration = video.duration
      const frames: FrameFile[] = []
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')!
      let idx = 0

      for (let t = 0; t < duration; t += intervalSec) {
        await new Promise<void>(res => {
          video.currentTime = t
          video.onseeked = () => {
            canvas.width = video.videoWidth
            canvas.height = video.videoHeight
            ctx.drawImage(video, 0, 0)
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
            const base64 = dataUrl.split(',')[1]
            const previewUrl = dataUrl
            const ts = new Date(t * 1000).toISOString().substr(11, 8)
            frames.push({ index: idx++, name: `frame_${ts.replace(/:/g,'.')}`, base64, mimeType:'image/jpeg', previewUrl, timestamp: ts })
            res()
          }
        })
      }
      URL.revokeObjectURL(video.src)
      resolve(frames)
    })
  })
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function Home() {
  const [config, setConfig]       = useState<ModelConfig>(DEFAULT_CONFIG)
  const [frames, setFrames]       = useState<FrameFile[]>([])
  const [refCsv, setRefCsv]       = useState<Record<string,string>>({})
  const [refCsvName, setRefCsvName] = useState('')
  const [videoInterval, setVideoInterval] = useState(5)
  const [extracting, setExtracting] = useState(false)
  const [loading, setLoading]     = useState(false)
  const [progress, setProgress]   = useState(0)
  const [report, setReport]       = useState<LQAReport|null>(null)
  const [error, setError]         = useState('')
  const imgRef = useRef<HTMLInputElement>(null)
  const vidRef = useRef<HTMLInputElement>(null)
  const csvRef = useRef<HTMLInputElement>(null)

  const addImages = useCallback(async (files: FileList) => {
    const newFrames: FrameFile[] = []
    for (let i=0; i<files.length; i++) {
      const file = files[i]
      if (!file.type.startsWith('image/')) continue
      const base64 = await new Promise<string>(res => {
        const r = new FileReader()
        r.onload = () => res((r.result as string).split(',')[1])
        r.readAsDataURL(file)
      })
      newFrames.push({ index: frames.length+i, name: file.name, base64, mimeType: file.type, previewUrl: URL.createObjectURL(file) })
    }
    setFrames(prev => [...prev, ...newFrames])
  }, [frames.length])

  const handleVideo = async (file: File) => {
    setExtracting(true)
    try {
      const extracted = await extractVideoFrames(file, videoInterval)
      setFrames(prev => [...prev, ...extracted])
    } finally { setExtracting(false) }
  }

  const handleRefCsv = (file: File) => {
    setRefCsvName(file.name)
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: (r) => {
        const map: Record<string,string> = {}
        ;(r.data as Record<string,string>[]).forEach(row => {
          const s = row.source||row.Source||row.src||''
          const t = row.target||row.Target||row.translation||''
          if (s && t) map[s] = t
        })
        setRefCsv(map)
      },
    })
  }

  const exportCSV = (rpt: LQAReport) => {
    const rows = [['Frame','Timestamp','Severity','Category','Description','Source Text','Suggestion']]
    rpt.results.forEach(r => {
      if (r.issues.length===0) rows.push([r.frameName, r.timestamp||'','','','Pass','',''])
      else r.issues.forEach(iss => rows.push([r.frameName, r.timestamp||'', SEV_META[iss.severity].label, iss.category, iss.description, iss.sourceText||'', iss.suggestion||'']))
    })
    const csv = rows.map(r => r.map(c=>`"${c.replace(/"/g,'""')}"`).join(',')).join('\n')
    const a = Object.assign(document.createElement('a'),{href:URL.createObjectURL(new Blob([csv],{type:'text/csv'})),download:'gamelqa-report.csv'})
    a.click()
  }

  const run = async () => {
    setError(''); setReport(null); setLoading(true); setProgress(0)
    try {
      const CHUNK = 3; const all: FrameResult[] = []
      for (let i=0; i<frames.length; i+=CHUNK) {
        const chunk = frames.slice(i,i+CHUNK)
        const res = await fetch('/api/analyze', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({
            frames: chunk.map(f=>({index:f.index,name:f.name,base64:f.base64,mimeType:f.mimeType,timestamp:f.timestamp})),
            referenceStrings: Object.keys(refCsv).length>0 ? refCsv : undefined,
            modelConfig: config,
          }),
        })
        const data = await res.json()
        if (data.error) throw new Error(data.error)
        all.push(...data.results)
        setProgress(Math.round((all.length/frames.length)*100))
      }
      setReport({
        totalFrames: all.length,
        passCount:   all.filter(r=>r.issues.length===0).length,
        critical:    all.reduce((a,r)=>a+r.issues.filter((i:LQAIssue)=>i.severity==='critical').length,0),
        major:       all.reduce((a,r)=>a+r.issues.filter((i:LQAIssue)=>i.severity==='major').length,0),
        minor:       all.reduce((a,r)=>a+r.issues.filter((i:LQAIssue)=>i.severity==='minor').length,0),
        results:     all,
      })
    } catch(e:unknown) { setError(e instanceof Error ? e.message : 'Unknown error') }
    finally { setLoading(false); setProgress(0) }
  }

  return (
    <div style={{ display:'grid', gridTemplateRows:'auto 1fr', minHeight:'100vh' }}>
      <header style={{
        borderBottom:'1px solid var(--border)', padding:'0 28px',
        display:'flex', alignItems:'center', gap:16, height:56,
        position:'sticky', top:0, zIndex:100,
        background:'rgba(248,245,240,0.92)', backdropFilter:'blur(12px)',
      }}>
        <span style={{ fontFamily:'var(--display)', fontSize:22, fontWeight:500, letterSpacing:'-0.01em', color:'var(--ink)' }}>
          Game<span style={{ color:'var(--amber)' }}>LQA</span>
        </span>
        <span style={{ fontSize:11, color:'var(--ink4)', fontWeight:500, letterSpacing:'0.08em', textTransform:'uppercase' }}>
          Vision AI · Localization QA
        </span>
        <div style={{ marginLeft:'auto' }}>
          <div style={{ display:'flex', alignItems:'center', gap:6, fontSize:11, color:'var(--accent)', background:'var(--accent-d)', padding:'4px 10px', borderRadius:20, fontWeight:500 }}>
            <span style={{ width:6,height:6,borderRadius:'50%',background:'var(--accent)',display:'inline-block' }} />
            {config.provider==='ollama' ? `Local · ${config.ollamaModel}` : config.provider==='anthropic' ? `Anthropic · ${config.anthropicModel}` : `Cloud · ${config.openaiModel}`}
          </div>
        </div>
      </header>

      <div style={{ display:'grid', gridTemplateColumns:'320px 1fr', height:'calc(100vh - 56px)', overflow:'hidden' }}>

        {/* Sidebar */}
        <aside style={{ borderRight:'1px solid var(--border)', background:'var(--bg2)', padding:'20px 16px', overflowY:'auto', display:'flex', flexDirection:'column', gap:16 }}>

          <div className="card" style={{ padding:16 }}>
            <ModelPanel config={config} onChange={setConfig} />
          </div>

          {/* Screenshot upload */}
          <div className="card" style={{ padding:16, display:'flex', flexDirection:'column', gap:10 }}>
            <span className="label">Screenshots</span>
            <div
              onClick={() => imgRef.current?.click()}
              onDrop={e=>{e.preventDefault(); addImages(e.dataTransfer.files)}}
              onDragOver={e=>e.preventDefault()}
              style={{ border:'1.5px dashed var(--border2)', borderRadius:10, padding:'16px 12px', textAlign:'center', cursor:'pointer', background:'var(--surface)', transition:'all 0.15s' }}
            >
              <div style={{ fontSize:12, color:'var(--ink2)', marginBottom:2 }}>Drop screenshots or click</div>
              <div style={{ fontSize:10, color:'var(--ink3)' }}>PNG · JPG · WEBP</div>
            </div>
            <input ref={imgRef} type="file" accept="image/*" multiple style={{display:'none'}} onChange={e=>e.target.files && addImages(e.target.files)} />
          </div>

          {/* Video upload */}
          <div className="card" style={{ padding:16, display:'flex', flexDirection:'column', gap:10 }}>
            <span className="label">Video <span style={{color:'var(--ink4)',textTransform:'none',fontWeight:400,fontSize:10}}>— auto frame extraction</span></span>
            <div style={{ display:'flex', gap:8, alignItems:'center' }}>
              <span style={{ fontSize:11, color:'var(--ink2)', whiteSpace:'nowrap' }}>Every</span>
              <input type="number" min={1} max={60} value={videoInterval} onChange={e=>setVideoInterval(Number(e.target.value))} style={{ width:60 }} />
              <span style={{ fontSize:11, color:'var(--ink2)', whiteSpace:'nowrap' }}>seconds</span>
            </div>
            <button onClick={()=>vidRef.current?.click()} disabled={extracting} style={{ padding:'8px', borderRadius:8, cursor:'pointer', fontFamily:'var(--body)', fontSize:12, fontWeight:500, border:'1px solid var(--border2)', background:'var(--surface)', color:'var(--ink2)' }}>
              {extracting ? '⏳ Extracting frames…' : '🎬 Upload Video'}
            </button>
            <input ref={vidRef} type="file" accept="video/*" style={{display:'none'}} onChange={e=>e.target.files?.[0] && handleVideo(e.target.files[0])} />
          </div>

          {/* Frames list */}
          {frames.length > 0 && (
            <div className="card" style={{ padding:12, display:'flex', flexDirection:'column', gap:6 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:4 }}>
                <span className="label" style={{margin:0}}>{frames.length} frames</span>
                <button onClick={()=>setFrames([])} style={{ fontSize:10, color:'var(--ink3)', background:'none', border:'none', cursor:'pointer' }}>Clear all</button>
              </div>
              <div style={{ maxHeight:160, overflowY:'auto', display:'flex', flexDirection:'column', gap:4 }}>
                {frames.map((f,i)=>(
                  <div key={i} style={{ display:'flex', alignItems:'center', gap:8, background:'var(--surface2)', borderRadius:6, padding:'4px 8px' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.previewUrl} alt="" style={{ width:32, height:22, objectFit:'cover', borderRadius:3 }} />
                    <span style={{ fontSize:10, color:'var(--ink2)', flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{f.name}</span>
                    {f.timestamp && <span style={{ fontSize:10, color:'var(--ink3)' }}>{f.timestamp}</span>}
                    <button onClick={()=>setFrames(prev=>prev.filter((_,j)=>j!==i))} style={{ background:'none', border:'none', color:'var(--ink4)', cursor:'pointer', fontSize:13 }}>×</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reference CSV */}
          <div className="card" style={{ padding:16, display:'flex', flexDirection:'column', gap:10 }}>
            <span className="label">Reference Strings <span style={{color:'var(--ink4)',textTransform:'none',fontWeight:400}}>optional</span></span>
            <div onClick={()=>csvRef.current?.click()} style={{ border:'1.5px dashed var(--border2)', borderRadius:10, padding:'14px 12px', textAlign:'center', cursor:'pointer', background:'var(--surface)' }}>
              {Object.keys(refCsv).length > 0 ? (
                <>
                  <div style={{fontSize:11,color:'var(--accent)',fontWeight:500}}>{refCsvName}</div>
                  <div style={{fontSize:10,color:'var(--ink3)'}}>{Object.keys(refCsv).length} strings</div>
                </>
              ) : (
                <>
                  <div style={{fontSize:12,color:'var(--ink2)',marginBottom:2}}>Upload reference CSV</div>
                  <div style={{fontSize:10,color:'var(--ink3)'}}>Columns: source, target</div>
                </>
              )}
            </div>
            <input ref={csvRef} type="file" accept=".csv" style={{display:'none'}} onChange={e=>e.target.files?.[0] && handleRefCsv(e.target.files[0])} />
          </div>

          <button onClick={run} disabled={loading||frames.length===0} style={{
            padding:'12px', borderRadius:10, border:'none',
            cursor: frames.length>0&&!loading ? 'pointer':'not-allowed',
            fontFamily:'var(--body)', fontSize:14, fontWeight:600, transition:'all 0.15s',
            background: frames.length>0&&!loading ? 'var(--accent)':'var(--border2)',
            color: frames.length>0&&!loading ? '#fff':'var(--ink4)',
            boxShadow: frames.length>0&&!loading ? '0 2px 8px rgba(91,159,212,0.3)':'none',
          }}>
            {loading ? `Analyzing… ${progress}%` : `▶  Analyze${frames.length>0?` (${frames.length} frames)`:''}`}
          </button>

          {loading && (
            <div style={{ height:4, background:'var(--border)', borderRadius:2, overflow:'hidden' }}>
              <div style={{ height:'100%', width:`${progress}%`, background:'var(--accent)', transition:'width 0.4s ease', borderRadius:2 }} />
            </div>
          )}
        </aside>

        {/* Results */}
        <main style={{ overflowY:'auto', padding:24, display:'flex', flexDirection:'column', gap:14 }}>
          {error && (
            <div style={{ background:'var(--red-d)', border:'1px solid var(--red)', borderRadius:'var(--r2)', padding:'12px 16px', fontSize:13, color:'var(--red)' }}>
              ✗ {error}
            </div>
          )}

          {report ? (
            <>
              <ReportSummary report={report} onExport={()=>exportCSV(report)} />
              {report.results.map(result=>(
                <FrameCard key={result.frameIndex} result={result} previewUrl={frames.find(f=>f.index===result.frameIndex)?.previewUrl??''} />
              ))}
            </>
          ) : (
            <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:16, opacity:0.35 }}>
              <div style={{ fontFamily:'var(--display)', fontSize:64, lineHeight:1 }}>🎮</div>
              <div style={{ fontSize:13, color:'var(--ink2)', textAlign:'center', lineHeight:2 }}>
                Upload screenshots or a video on the left<br />then hit Analyze
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
