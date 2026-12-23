import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Stars, Environment, Lightformer, Html } from '@react-three/drei'
import { EffectComposer, N8AO, SMAA, ToneMapping, Bloom } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { DOORS, GATE, ROOMS, PLOT, PLOT_EDGES, FLOOR, dimsOf } from './plan.js'
import { get, set, live, useStore } from './store.js'
import { floorAt, blocked, yawTo, EYE } from './walk.js'

export const TIMES={
  morning:{sun:[22,11,6],color:'#ffe3bd',int:2.6,hemi:['#cfe2ff','#6b6a3c'],h:0.75,env:0.55,lamp:0.6,sky:['#5f8fc4','#e8dcc8','#ffd9a0'],fog:'#d8dcd6',exp:0.95,glow:0.35},
  afternoon:{sun:[6,24,9],color:'#fff6e8',int:3.1,hemi:['#bcd8ff','#72744a'],h:0.85,env:0.65,lamp:0.4,sky:['#3f7fc8','#cfe2ee','#fff4d0'],fog:'#c9dcea',exp:0.9,glow:0.15},
  sunset:{sun:[-22,8.5,7],color:'#ffb066',int:3.0,hemi:['#f3c8a8','#4f4a30'],h:0.65,env:0.5,lamp:1.6,sky:['#4d6390','#f0ac74','#ffd28a'],fog:'#e0a679',exp:1.0,glow:1.8},
  night:{sun:[-8,18,-10],color:'#8fa8e0',int:0.6,hemi:['#4a5c96','#1d2016'],h:0.6,env:0.16,lamp:2.6,sky:['#050914','#141d36','#26304e'],fog:'#111a30',exp:1.05,glow:3.0},
}

function SkyDome({t}){
  const u=useMemo(()=>({top:{value:new THREE.Color()},hor:{value:new THREE.Color()},glow:{value:new THREE.Color()},sun:{value:new THREE.Vector3()}}),[])
  u.top.value.set(t.sky[0]);u.hor.value.set(t.sky[1]);u.glow.value.set(t.sky[2]);u.sun.value.set(t.sun[0],t.sun[1]*0.6,t.sun[2]).normalize()
  const ref=useRef(); useFrame(({camera})=>ref.current.position.copy(camera.position))
  return <mesh ref={ref} renderOrder={-1} frustumCulled={false}><sphereGeometry args={[300,32,16]}/><shaderMaterial side={THREE.BackSide} depthWrite={false} fog={false} uniforms={u}
    vertexShader="varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}"
    fragmentShader={`uniform vec3 top,hor,glow,sun;varying vec3 d;void main(){vec3 v=normalize(d);float h=max(v.y,0.0);vec3 c=mix(hor,top,pow(h,0.55));
      float s=max(dot(v,sun),0.0);c+=glow*(pow(s,8.0)*0.35+pow(s,900.0)*3.0);
      float n=sin(v.x*9.0+sin(v.z*7.0)*2.0)*sin(v.z*11.0+v.x*4.0);c=mix(c,glow,smoothstep(0.35,1.0,n)*smoothstep(0.02,0.18,h)*(1.0-smoothstep(0.2,0.5,h))*0.35);
      gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`}/></mesh>
}
function Lighting({world,M,quality}){
  const time=useStore(s=>s.time), view=useStore(s=>s.view), roof=useStore(s=>s.roof), t=TIMES[time]
  const pool=useRef([]), {gl,scene}=useThree(), N=quality==='high'?8:4
  useEffect(()=>{gl.toneMappingExposure=t.exp;M.glow.emissiveIntensity=t.glow;scene.environmentIntensity=t.env
    world.groups.glass.children.forEach(m=>{m.material.emissive.set('#ffab4a');m.material.emissiveIntensity=time==='night'&&view!=='walk'?1.3:0;m.material.opacity=time==='night'&&view!=='walk'?0.65:0.24}) },[time,view,roof])
  const acc=useRef(1)
  useFrame(({camera},dt)=>{ // a small pool of lamps follows the viewer
    if((acc.current+=dt)<0.25)return;acc.current=0
    const c=get().view==='walk'?camera.position:new THREE.Vector3(3,3,5)
    const near=[...world.lamps].sort((a,b)=>c.distanceToSquared(new THREE.Vector3(...a.p))-c.distanceToSquared(new THREE.Vector3(...b.p)))
    pool.current.forEach((l,i)=>{const n=near[i];if(!l||!n)return;l.position.set(...n.p);l.intensity=t.lamp*n.power*2.2})
  })
  useEffect(()=>{acc.current=1},[time])
  const indoorsLit = view!=='walk' && !roof
  return <>
    <color attach="background" args={[t.fog]}/>
    <fog attach="fog" args={[t.fog, view==='walk'?35:400, view==='walk'?110:900]}/>
    <SkyDome t={t}/>
    {time==='night'&&<Stars radius={140} depth={30} count={2500} factor={4} fade/>}
    <hemisphereLight args={[t.hemi[0],t.hemi[1],t.h+(indoorsLit?0.3:0)]}/>
    <directionalLight position={t.sun} color={t.color} intensity={t.int} castShadow shadow-mapSize={quality==='high'?[4096,4096]:[2048,2048]}
      shadow-camera-left={-22} shadow-camera-right={22} shadow-camera-top={22} shadow-camera-bottom={-22} shadow-camera-far={90} shadow-bias={-0.0002} shadow-normalBias={0.03}/>
    {Array.from({length:N},(_,i)=><pointLight key={i} ref={el=>pool.current[i]=el} color="#ffc67e" distance={7} decay={1.7} intensity={0}/>)}
    <Environment resolution={128} frames={1}>
      <color attach="background" args={['#6d6a62']}/>
      <Lightformer intensity={2.2} color="#fff1dc" position={[0,6,0]} rotation-x={Math.PI/2} scale={[10,10,1]}/>
      <Lightformer intensity={1.4} color="#ffd2a0" position={[-8,2,0]} rotation-y={Math.PI/2} scale={[14,3,1]}/>
      <Lightformer intensity={0.9} color="#c6dcff" position={[8,3,2]} rotation-y={-Math.PI/2} scale={[14,4,1]}/>
      <Lightformer intensity={0.6} color="#8fa05a" position={[0,-4,0]} rotation-x={-Math.PI/2} scale={[14,14,1]}/>
    </Environment>
  </>
}

function Door({d,M}){
  const open=useStore(s=>!!s.doors[d.id]), ref=useRef()
  const base=Math.atan2(-d.dir[1],d.dir[0])
  useFrame((_,dt)=>{ref.current.rotation.y=THREE.MathUtils.damp(ref.current.rotation.y,base+(open?d.swing*1.62:0),6,dt)})
  const toggle=(e)=>{if(e.delta>6)return;e.stopPropagation();set(s=>({doors:{...s.doors,[d.id]:!s.doors[d.id]}}))}
  const main=d.id==='main'
  return <group position={[d.hinge[0],FLOOR,d.hinge[1]]}><group ref={ref} rotation-y={base} onClick={toggle}>
    <mesh position={[d.w/2,1.07,0]} material={main?M.walnut:M.teak} castShadow receiveShadow><boxGeometry args={[d.w-0.1,2.12,0.05]}/></mesh>
    {[0.55,1.55].map(y=><mesh key={y} position={[d.w/2,y,0]} material={main?M.teak:M.walnut}><boxGeometry args={[d.w-0.36,0.7,0.062]}/></mesh>)}
    <mesh position={[d.w-0.17,1.05,0]} material={M.steel}><boxGeometry args={[0.03,0.14,0.13]}/></mesh>
  </group></group>
}
function Gate({M}){
  const open=useStore(s=>!!s.doors.gate), ref=useRef(), k=useRef(0)
  const ang=Math.atan2(-GATE.d[1],GATE.d[0])
  useFrame((_,dt)=>{k.current=THREE.MathUtils.damp(k.current,open?1:0,3.5,dt)
    // the two leaves swing inwards
    ref.current.children[0].rotation.y=-k.current*1.6*ref.current.userData.s; ref.current.children[1].rotation.y=Math.PI+k.current*1.6*ref.current.userData.s })
  const s=useMemo(()=>{const nx=Math.sin(ang),nz=Math.cos(ang);return (nx*GATE.n[0]+nz*GATE.n[1])>0?1:-1},[])
  const leaf=(key,x,rot)=><group key={key} position={[x,0,0]} rotation-y={rot} onClick={e=>{if(e.delta>6)return;e.stopPropagation();set(q=>({doors:{...q.doors,gate:!q.doors.gate}}))}}>
    {Array.from({length:11},(_,i)=><mesh key={i} position={[0.14+i*0.142,0.82,0]} material={M.teak} castShadow><boxGeometry args={[0.09,1.45,0.05]}/></mesh>)}
    {[0.14,0.8,1.55].map(y=><mesh key={y} position={[0.84,y,0]} material={M.dark}><boxGeometry args={[1.64,0.08,0.07]}/></mesh>)}
  </group>
  return <group position={[GATE.c[0],0,GATE.c[1]]} rotation-y={ang}><group ref={ref} userData={{s}}>{leaf(0,-GATE.w/2+0.02,0)}{leaf(1,GATE.w/2-0.02,Math.PI)}</group></group>
}

function Walker({world}){
  const {camera,gl}=useThree(), view=useStore(s=>s.view)
  useEffect(()=>{
    if(view!=='walk')return
    camera.near=0.06;camera.far=600
    const el=gl.domElement; let drag=null
    const down=e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0}}
    const move=e=>{const locked=document.pointerLockElement===el
      let dx,dy,k=e.pointerType==='touch'?0.0052:0.0034
      if(locked){dx=e.movementX;dy=e.movementY;k=0.0022}else{if(!drag||e.pointerId!==drag.id)return;dx=e.clientX-drag.x;dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy)}
      live.yaw-=dx*k;live.pitch=Math.max(-1.35,Math.min(1.35,live.pitch-dy*k));if(live.route&&drag?.moved>8){live.route.end=null}}
    const up=()=>{drag=null}
    const wheel=e=>{e.preventDefault();live.fov=Math.max(28,Math.min(85,live.fov+e.deltaY*0.03))}
    el.addEventListener('pointerdown',down);window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);el.addEventListener('wheel',wheel,{passive:false})
    return ()=>{el.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);el.removeEventListener('wheel',wheel);if(document.pointerLockElement)document.exitPointerLock()}
  },[view])
  const acc=useRef(0)
  useFrame((_,rawDt)=>{
    if(get().view!=='walk')return
    const dt=Math.min(rawDt,0.05), k=live.keys, s=get()
    let f=(k.KeyW||k.ArrowUp?1:0)-(k.KeyS||k.ArrowDown?1:0)-live.joy[1], r=(k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0)+live.joy[0]
    const len=Math.hypot(f,r); if(len>1){f/=len;r/=len}
    if(len>0.05&&live.route){live.route=null;set({travelling:false})}
    if(live.route){
      const R=live.route
      if(R.pts.length){const [tx,tz]=R.pts[0],dx=tx-live.x,dz=tz-live.z,d=Math.hypot(dx,dz),step=Math.min(d,2.4*dt*(R.pts.length>5?1.5:1))
        // open any door or the gate just ahead
        const need={}
        for(const door of DOORS){const cx=door.hinge[0]+door.dir[0]*door.w/2,cz=door.hinge[1]+door.dir[1]*door.w/2;if(!s.doors[door.id]&&Math.hypot(cx-live.x,cz-live.z)<1.5)need[door.id]=true}
        if(!s.doors.gate&&Math.hypot(GATE.c[0]-live.x,GATE.c[1]-live.z)<3&&R.pts.length)need.gate=true
        if(Object.keys(need).length)set(q=>({doors:{...q.doors,...need}}))
        if(d>0.001){live.x+=dx/d*step;live.z+=dz/d*step; const want=yawTo(live.x,live.z,tx,tz);let a=Math.atan2(Math.sin(want-live.yaw),Math.cos(want-live.yaw));if(d>0.35&&R.end)live.yaw+=a*Math.min(1,dt*5);live.pitch*=1-dt*2}
        if(d-step<0.02)R.pts.shift()
      } else if(R.end){const a=Math.atan2(Math.sin(R.end.yaw-live.yaw),Math.cos(R.end.yaw-live.yaw));live.yaw+=a*Math.min(1,dt*4);live.pitch+=(R.end.pitch-live.pitch)*Math.min(1,dt*4)
        if(Math.abs(a)<0.02){live.route=null;set({travelling:false})}}
      else {live.route=null;set({travelling:false})}
    } else {
      const speed=(k.ShiftLeft||k.ShiftRight?3.6:2.0)*(s.fly?1.8:1)*dt, sy=Math.sin(live.yaw), cy=Math.cos(live.yaw)
      const mx=(-sy*f+cy*r)*speed, mz=(-cy*f-sy*r)*speed
      if(s.fly){live.x+=mx;live.z+=mz}
      else{const stuck=blocked(world,live.x,live.z,s.doors)
        if(stuck||!blocked(world,live.x+mx,live.z,s.doors))live.x+=mx
        if(stuck||!blocked(world,live.x,live.z+mz,s.doors))live.z+=mz}
    }
    if(s.fly){live.y+=((k.Space?1:0)-(k.KeyC?1:0))*2.5*dt;live.y=Math.max(0,Math.min(14,live.y))}
    else{const g=floorAt(live.x,live.z)
      if(k.Space&&live.vy===0&&Math.abs(live.y-g)<0.02)live.vy=3.0
      if(live.vy!==0){live.vy-=9.8*dt;live.y+=live.vy*dt;if(live.y<=g&&live.vy<0){live.y=g;live.vy=0}}
      else live.y=THREE.MathUtils.damp(live.y,g,12,dt)}
    camera.position.set(live.x,live.y+EYE,live.z); camera.rotation.set(live.pitch,live.yaw,0,'YXZ')
    // keep a natural horizontal angle on tall screens
    const fov=camera.aspect<1?Math.min(95,live.fov+16):live.fov
    if(Math.abs(camera.fov-fov)>0.05){camera.fov=THREE.MathUtils.damp(camera.fov,fov,10,dt);camera.updateProjectionMatrix()}
    if((acc.current+=dt)<0.15)return; acc.current=0
    let near=null,best=1.7
    for(const d of [...DOORS,{id:'gate',name:'Entry gate',hinge:GATE.c,dir:[0,0],w:0}]){const cx=d.hinge[0]+d.dir[0]*d.w/2,cz=d.hinge[1]+d.dir[1]*d.w/2,dist=Math.hypot(cx-live.x,cz-live.z)-(d.id==='gate'?1.2:0);if(dist<best){best=dist;near={id:d.id,name:d.name}}}
    if(near?.id!==s.near?.id)set({near})
    if(!live.route){ const room=ROOMS.find(q=>live.x>q.r[0]&&live.x<q.r[2]&&live.z>q.r[1]&&live.z<q.r[3])
      const here=room?room.name:(Math.hypot(live.x-GATE.c[0],live.z-GATE.c[1])<3?'Western entry gate':'Garden'), hereDims=room?dimsOf(room.id):(here==='Garden'?'Plot 489.70 m²':'Opening 3.4 m (estimated)')
      if(here!==s.here)set({here,hereDims}) }
  })
  return null
}

function Overview(){
  const view=useStore(s=>s.view), {camera,size}=useThree(), ref=useRef(), [rk,setRk]=useState(0)
  useFrame(()=>{if(live.reset!==rk)setRk(live.reset)})
  useEffect(()=>{
    if(view==='walk')return
    const narrow=Math.max(1,1.35*size.height/size.width), target=new THREE.Vector3(0.5,0.5,4.5)
    const fov=view==='plan'?16:view==='orbit'?42:38; camera.fov=fov
    const p={orbit:[-24,13,-8],bird:[0.5,48,22],plan:[0.5,98,4.52],cutaway:[-8,17,22]}[view]
    camera.position.set(...p).sub(target).multiplyScalar(narrow).add(target); camera.near=1; camera.far=900; camera.updateProjectionMatrix()
    if(ref.current){ref.current.target.copy(target);ref.current.update()} else camera.lookAt(target)
  },[view,rk])
  if(view==='walk')return null
  return <OrbitControls ref={ref} key={view} target={[0.5,0.5,4.5]} enableDamping enableRotate={view!=='plan'} enablePan maxPolarAngle={1.5} minDistance={6} maxDistance={400}
    mouseButtons={view==='plan'?{LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN}:undefined} touches={view==='plan'?{ONE:THREE.TOUCH.PAN,TWO:THREE.TOUCH.DOLLY_PAN}:undefined}/>
}

function Labels(){
  const view=useStore(s=>s.view); if(view!=='plan')return null
  return <>
    {ROOMS.filter(q=>q.id!=='passage').map(q=><Html key={q.id} position={[(q.r[0]+q.r[2])/2+(q.id==='sitout'?-0.3:q.id==='utility'?0.35:q.id==='dining'?0.3:0),3,(q.r[1]+q.r[3])/2+(q.id==='sitout'?1.1:q.id==='utility'?0.9:q.id==='porch'?-0.6:0)]} center zIndexRange={[5,0]}>
      <div className="lbl"><b>{({ens1:'En-suite',ens2:'En-suite',ens3:'En-suite',wr:'WR',utility:'Utility',kitchen:'Kitchen'})[q.id]??q.name}</b>{!q.id.startsWith('ens')&&q.id!=='wr'&&<span>{dimsOf(q.id).replace(' (estimated)',' est.')}</span>}</div></Html>)}
    {PLOT.map((a,i)=>{const b=PLOT[(i+1)%PLOT.length];return <Html key={i} position={[(a[0]+b[0])/2,1.5,(a[1]+b[1])/2]} center zIndexRange={[5,0]}><div className="edge">{PLOT_EDGES[i].toFixed(2)}</div></Html>})}
    <Html position={[18,0,-5]} center zIndexRange={[5,0]}><div className="north">N ↑</div></Html>
  </>
}

export default function Scene({world,M,quality}){
  const view=useStore(s=>s.view), roof=useStore(s=>s.roof), {gl}=useThree()
  const cut=view==='cutaway'||view==='plan', walk=view==='walk'
  useEffect(()=>{gl.localClippingEnabled=true
    const planes=cut?[new THREE.Plane(new THREE.Vector3(0,-1,0),FLOOR+1.2)]:null
    for(const layer of ['walls','glass']) world.groups[layer]?.children.forEach(m=>{
      if(!m.userData.own){m.material=m.material.clone();m.userData.own=true;m.userData.base=m.material}
      m.material.clippingPlanes=planes; m.material.clipShadows=true; m.material.needsUpdate=true })
  },[cut])
  const showRoof=roof&&!cut
  return <>
    <Lighting world={world} M={M} quality={quality}/>
    {Object.entries(world.groups).map(([name,g])=><primitive key={name} object={g}
      visible={name==='roof'?showRoof: name==='ceil'?showRoof&&walk : name==='caps'?cut:true}/>)}
    {!cut&&DOORS.map(d=><Door key={d.id} d={d} M={M}/>)}
    <Gate M={M}/>
    <Walker world={world}/><Overview/><Labels/>
    {quality==='high'&&<EffectComposer multisampling={0}>
      <N8AO aoRadius={0.55} intensity={2.2} distanceFalloff={0.6} halfRes/>
      <Bloom intensity={0.35} luminanceThreshold={1.1} mipmapBlur/>
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC}/><SMAA/>
    </EffectComposer>}
  </>
}
