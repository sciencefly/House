import { useEffect, useRef, useState } from 'react'
import { STOPS, ROOMS, PLOT, WALLS, GATE, PLOT_AREA } from './plan.js'
import { get, set, live, useStore } from './store.js'
import { goStop } from './walk.js'

const VIEWS=[['walk','Walk'],['orbit','Orbit'],['bird',"Bird's eye"],['plan','Floor plan'],['cutaway','Cutaway']]
const TIME=[['morning','Morning'],['afternoon','Afternoon'],['sunset','Sunset'],['night','Night']]
const stopFor={living:3,dining:4,kitchen:5,utility:6,master:7,wr:7,ens1:8,bed2:9,ens2:10,bed3:11,ens3:12,sitout:2,porch:1,yard:13}

function Minimap({world}){
  const dot=useRef(), [open,setOpen]=useState(()=>window.innerWidth>700), view=useStore(s=>s.view)
  useEffect(()=>{let id;const f=()=>{dot.current?.setAttribute('transform',`translate(${live.x} ${live.z}) rotate(${-live.yaw*180/Math.PI})`);id=requestAnimationFrame(f)};f();return()=>cancelAnimationFrame(id)},[open])
  if(!open)return <button className="pill mapbtn" onClick={()=>setOpen(true)}>Show map</button>
  return <div className="panel map">
    <button className="close" aria-label="Hide map" onClick={()=>setOpen(false)}>×</button>
    <svg viewBox="-15 -8.2 30.6 26.6" role="img" aria-label="Floor plan map. Select a room to walk there.">
      <polygon points={PLOT.map(p=>p.join(',')).join(' ')} className="plot"/>
      {ROOMS.map(q=><rect key={q.id} x={q.r[0]} y={q.r[1]} width={q.r[2]-q.r[0]} height={q.r[3]-q.r[1]} className={'room r-'+q.id}
        onClick={()=>stopFor[q.id]!=null&&goStop(stopFor[q.id],world)}><title>{q.name}</title></rect>)}
      {WALLS.map((w,i)=><rect key={i} x={w.r[0]} y={w.r[1]} width={w.r[2]-w.r[0]} height={w.r[3]-w.r[1]} className="wall"/>)}
      {[['Living',2.2,2.2],['Dining',2.5,6.2],['Kitchen',0,9.8],['Master',6.6,8],['Bed 2',6.3,0.3],['Bed 3',7.5,4],['Porch',-3.7,7]].map(([t,x,z])=><text key={t} x={x} y={z}>{t}</text>)}
      <line x1={GATE.a[0]} y1={GATE.a[1]} x2={GATE.b[0]} y2={GATE.b[1]} className="gate" onClick={()=>goStop(0,world)}/>
      <text x="13" y="-5.9" className="n">N↑</text>
      {view==='walk'&&<g ref={dot}><path d="M0 0 L-1.4 -2.4 A2.8 2.8 0 0 1 1.4 -2.4 Z" className="cone"/><circle r="0.45" className="me"/></g>}
    </svg>
  </div>
}

function Joystick(){
  const knob=useRef(), base=useRef()
  const move=e=>{const r=base.current.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}
    live.joy=[x,y];knob.current.style.transform=`translate(${x*34}px,${y*34}px)`}
  const end=()=>{live.joy=[0,0];knob.current.style.transform=''}
  return <div className="joy" ref={base} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move(e)}} onPointerMove={e=>e.buttons&&move(e)} onPointerUp={end} onPointerCancel={end}><i ref={knob}/></div>
}

export default function UI({world,quality,setQuality}){
  const s=useStore(x=>x), [rooms,setRooms]=useState(false), [help,setHelp]=useState(false), [msg,setMsg]=useState('')
  const walk=s.view==='walk'
  const toggleDoor=id=>set(q=>({doors:{...q.doors,[id]:!q.doors[id]}}))
  useEffect(()=>{
    const down=e=>{ if(e.target.tagName==='SELECT')return; live.keys[e.code]=true
      if(e.code==='Space'){e.preventDefault();document.activeElement?.blur?.()}
      if(!get().started&&/^(Key[WASD]|Arrow)/.test(e.code))set({started:true})
      if(e.repeat)return
      if(e.code==='KeyE'&&get().near)toggleDoor(get().near.id)
      if(e.code==='KeyF')set(q=>({fly:!q.fly}))
      if(e.code==='Escape'&&get().view==='walk'){ if(document.pointerLockElement)document.exitPointerLock(); set({view:'orbit'}) } }
    const up=e=>{live.keys[e.code]=false}
    const clear=()=>{live.keys={}}
    let was=false
    const lock=()=>{if(document.pointerLockElement)was=true;else if(was){was=false;if(get().view==='walk')set({view:'orbit'})}}
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);document.addEventListener('pointerlockchange',lock)
    return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('pointerlockchange',lock)}
  },[])
  const note=t=>{setMsg(t);setTimeout(()=>setMsg(''),3500)}
  const mouseLook=()=>{const c=document.querySelector('canvas');try{const p=c.requestPointerLock();p?.catch?.(()=>note('Mouse look is not available here. Drag to look around.'))}catch{note('Mouse look is not available here. Drag to look around.')}}
  const full=()=>{const d=document;if(d.fullscreenElement)d.exitFullscreen();else d.documentElement.requestFullscreen?.().catch(()=>note('Full screen is blocked in this preview. Open the downloaded file instead.'))??note('Full screen is not supported on this device.')}
  const reset=()=>{live.fov=70;live.keys={};if(walk){goStop(s.stop,world,{instant:true})}else live.reset++}
  const pick=v=>{live.route=null;set({view:v,travelling:false,started:true});if(v==='walk'&&STOPS[get().stop].id==='exterior')goStop(0,world,{instant:true})}
  const n=STOPS.length
  return <>
    {!s.started&&<div className="welcome"><div>
      <h1>Your house in Kerala, at golden hour</h1>
      <p>You are standing on the road outside the western gate.</p>
      <button className="primary" onClick={()=>{set(q=>({started:true,doors:{...q.doors,gate:true}}));setTimeout(()=>goStop(1,world),500)}}>Open the gate and walk in</button>
      <button className="ghost" onClick={()=>set({started:true})}>Explore on my own</button>
    </div></div>}
    {s.started&&<>
    <header className="panel where">
      <h2>{s.here}</h2><p>{s.hereDims}</p>
      <div className="bar" aria-label={`${s.visited.length} of ${n} places visited`}>{STOPS.map((q,i)=><button key={q.id} title={q.name} aria-label={q.name} className={(s.visited.includes(i)?'seen ':'')+(i===s.stop?'cur':'')} onClick={()=>goStop(i,world)}/>)}</div>
      <p className="small">{s.visited.length} of {n} places visited</p>
    </header>
    <nav className="top">
      <div className="panel seg" role="group" aria-label="Camera mode">{VIEWS.map(([v,t])=><button key={v} aria-pressed={s.view===v} onClick={()=>pick(v)}>{t}</button>)}</div>
      <div className="row">
        <select className="pill" aria-label="Time of day" value={s.time} onChange={e=>{set({time:e.target.value});e.target.blur()}}>{TIME.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
        <button className="pill" aria-pressed={s.roof} onClick={()=>set({roof:!s.roof})} disabled={s.view==='plan'||s.view==='cutaway'}>{s.roof?'Roof on':'Roof off'}</button>
        <button className="pill" onClick={reset}>Reset camera</button>
        <button className="pill" onClick={full}>Full screen</button>
        <button className="pill" aria-expanded={help} onClick={()=>setHelp(!help)}>Controls</button>
      </div>
      {help&&<div className="panel help">
        <p><b>W A S D</b> or arrows to walk, <b>Shift</b> to hurry</p><p><b>Drag</b> to look around, <b>scroll</b> to zoom</p><p><b>E</b> or click a door to open it</p><p><b>Space</b> to jump. <b>F</b> for free camera, then Space rises and C descends</p><p><b>Esc</b> leaves the walkthrough</p>
        <p>On a phone, use the circle to walk and swipe to look.</p>
        {walk&&<button className="pill" onClick={mouseLook}>Capture mouse to look</button>}
        <button className="pill" onClick={()=>setQuality(quality==='high'?'light':'high')}>Graphics: {quality==='high'?'high':'light'}</button>
        <p className="small">Plot {PLOT_AREA} m². Room sizes are yours; wall thickness, heights, utility, passage, en-suites and outdoor elements are estimated.</p>
      </div>}
    </nav>
    <div className="panel route">
      <button aria-label="Previous place" onClick={()=>goStop((s.stop+n-1)%n,world)}>‹</button>
      <button className="name" aria-expanded={rooms} onClick={()=>setRooms(!rooms)}><span>{s.travelling?'Walking to':'Place '+(s.stop+1)}</span>{STOPS[s.stop].name}</button>
      <button aria-label="Next place" className="next" onClick={()=>goStop((s.stop+1)%n,world)}>›</button>
      {rooms&&<ol className="panel list">{STOPS.map((q,i)=><li key={q.id}><button aria-current={i===s.stop} onClick={()=>{setRooms(false);goStop(i,world)}}>{q.name}</button></li>)}</ol>}
    </div>
    {walk&&s.near&&<button className="pill door" onClick={()=>toggleDoor(s.near.id)}>{s.doors[s.near.id]?'Close':'Open'} {s.near.name.toLowerCase()}</button>}
    <Minimap world={world}/>
    {walk&&<Joystick/>}
    {walk&&s.fly&&<div className="fly"><button className="pill" onPointerDown={()=>live.keys.Space=true} onPointerUp={()=>live.keys.Space=false} onPointerLeave={()=>live.keys.Space=false}>Rise</button><button className="pill" onPointerDown={()=>live.keys.KeyC=true} onPointerUp={()=>live.keys.KeyC=false} onPointerLeave={()=>live.keys.KeyC=false}>Descend</button></div>}
    {walk&&<button className="pill flybtn" aria-pressed={s.fly} onClick={()=>set({fly:!s.fly})}>{s.fly?'Back on foot':'Free camera'}</button>}
    </>}
    {msg&&<div className="toast" role="status">{msg}</div>}
  </>
}
