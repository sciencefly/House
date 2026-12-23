import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { FLOOR as F, H, WALLS, ROOMS, PLOT, GATE, DOORS } from './plan.js'
import { rnd } from './textures.js'

// Static geometry is collected per layer and material, then merged to keep draw calls low.
export function buildWorld(M){
  const layers={}, colliders=[], circles=[], lamps=[]
  const add=(layer,mat,geo,{uv=true}={})=>{ let g=geo.index?geo.toNonIndexed():geo
    if(uv){ const p=g.attributes.position,n=g.attributes.normal,u=new Float32Array(p.count*2)
      for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i))
        u[i*2]= ay>=ax&&ay>=az?p.getX(i): ax>az?p.getZ(i):p.getX(i); u[i*2+1]= ay>=ax&&ay>=az?p.getZ(i):p.getY(i)}
      g.setAttribute('uv',new THREE.BufferAttribute(u,2)) }
    ((layers[layer]??={})[mat]??=[]).push(g) }
  const box=(layer,mat,x0,y0,z0,x1,y1,z1,r=0)=>{const w=x1-x0,h=y1-y0,d=z1-z0; if(w<=0||h<=0||d<=0)return
    const g=r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1)):new THREE.BoxGeometry(w,h,d); g.translate(x0+w/2,y0+h/2,z0+d/2); add(layer,mat,g)}
  const cyl=(layer,mat,x,y,z,rt,rb,h,seg=16)=>{const g=new THREE.CylinderGeometry(rt,rb,h,seg);g.translate(x,y+h/2,z);add(layer,mat,g)}
  const solid=(x0,z0,x1,z1,top=2)=>colliders.push({x0,z0,x1,z1,top})
  // furniture helpers: heights are measured from the finished floor
  const fb=(mat,x0,z0,x1,z1,y0,y1,r=0.02)=>box('furn',mat,x0,F+y0,z0,x1,F+y1,z1,r)
  const lamp=(x,y,z,power=1)=>lamps.push({p:[x,y,z],power})

  /* ---------- walls, openings, frames ---------- */
  for(const w of WALLS){
    const [x0,z0,x1,z1]=w.r, alongX=(x1-x0)>(z1-z0), a0=alongX?x0:z0, a1=alongX?x1:z1, mat=w.ext?'wallExt':'wallInt'
    const piece=(layer,m,a,b,y0,y1,inset=0)=>alongX?box(layer,m,a,F+y0,z0+inset,b,F+y1,z1-inset):box(layer,m,x0+inset,F+y0,a,x1-inset,F+y1,b)
    const hit=(a,b)=>alongX?solid(a,z0,b,z1,H):solid(x0,a,x1,b,H)
    let at=a0
    const solidPiece=(a,b)=>{if(b-a<0.005)return;piece('walls',mat,a,b,0,H);hit(a,b);piece('caps','cap',a,b,1.2,1.215)}
    for(const o of [...w.o].sort((p,q)=>p.a-q.a)){
      solidPiece(at,o.a); at=o.b
      piece('walls',mat,o.a,o.b,o.head,H)
      if(o.sill>0){piece('walls',mat,o.a,o.b,0,o.sill);hit(o.a,o.b);piece('walls','teak',o.a-0.05,o.b+0.05,o.sill-0.04,o.sill+0.02,-0.04)}
      if(o.kind!=='open'){ // frame
        piece('walls','frame',o.a,o.a+0.06,o.sill,o.head,-0.015);piece('walls','frame',o.b-0.06,o.b,o.sill,o.head,-0.015)
        piece('walls','frame',o.a,o.b,o.head-0.07,o.head,-0.015) }
      if(o.kind==='window'){
        const t=alongX?(z1-z0):(x1-x0), ins=t/2-0.008
        piece('glass','glass',o.a+0.06,o.b-0.06,o.sill,o.head-0.06,ins)
        const n=Math.max(1,Math.round((o.b-o.a)/0.55))
        for(let i=1;i<n;i++){const c=o.a+(o.b-o.a)*i/n;piece('walls','frame',c-0.022,c+0.022,o.sill,o.head,t/2-0.03)}
        if(o.head-o.sill>1)piece('walls','frame',o.a,o.b,o.head-0.45,o.head-0.41,t/2-0.03)
        piece('walls','frame',o.a,o.b,o.sill,o.sill+0.05,-0.015)
      }
    }
    solidPiece(at,a1)
    // deep sunshade (chajja) above exterior windows
    if(w.ext) for(const o of w.o) if(o.kind==='window'){
      const cx=alongX?(o.a+o.b)/2:(x0+x1)/2, cz=alongX?(z0+z1)/2:(o.a+o.b)/2
      const inside=(x,z)=>ROOMS.some(q=>q.id!=='porch'&&q.id!=='yard'&&q.id!=='sitout'&&x>q.r[0]&&x<q.r[2]&&z>q.r[1]&&z<q.r[3])
      const s=alongX?(inside(cx,cz+0.4)?-1:1):(inside(cx+0.4,cz)?-1:1)
      if(alongX) box('walls','teak',o.a-0.15,F+o.head+0.06,s>0?z1:z0-0.45,o.b+0.15,F+o.head+0.12,s>0?z1+0.45:z0)
      else box('walls','teak',s>0?x1:x0-0.45,F+o.head+0.06,o.a-0.15,s>0?x1+0.45:x0,F+o.head+0.12,o.b+0.15)
    }
  }
  // stone feature cladding (outside faces)
  box('walls','stone',9.95,F,-1.95,10.05,F+H,1.9); box('walls','stone',-0.32,F,-0.3,0.55,F+H,-0.2); box('walls','stone',-0.3,F,-0.3,-0.2,F+H,0.45)
  box('walls','stone',8.0,F,10.0,8.75,F+H,10.09); box('walls','stone',4.55,F,10.0,5.6,F+H,10.09)

  /* ---------- plinth, floors, ceilings ---------- */
  for(const q of ROOMS){ if(q.id==='porch'||q.id==='yard')continue
    const [x0,z0,x1,z1]=q.r, p=0.16
    if(q.id!=='sitout'){
      box('base','stone',x0-p-0.06,0,z0-p-0.06,x1+p+0.06,F-0.07,z1+p+0.06)
      box('base',q.floor,x0-0.16,F-0.07,z0-0.16,x1+0.16,F+(rnd()*0.001),z1+0.16)
      box('ceil','ceiling',x0-0.1,F+H-0.02,z0-0.1,x1+0.1,F+H+0.06,z1+0.1)
    }
  }
  box('base','stone',-1.82,0,3.3,0.45,F-0.07,7.8); box('base','stoneFloor',-1.86,F-0.07,3.26,0.48,F+0.002,7.82)
  // steps
  for(let i=0;i<2;i++){const y=F-0.15*(i+1), o=0.3*(i+1)
    box('base','step',-1.86-o,0,3.3,-1.86-o+0.3,y,6.2)          // west, from the porch
    box('base','step',-1.86,0,3.26-o,-0.2,y,3.56-o)             // north, from the garden path
    box('base','step',2.2,0,11.57+o-0.3,3.6,y,11.57+o) }        // service yard
  // main beams and ceiling detail
  for(const z of [1.05,2.1,3.15]) box('ceil','teak',0,F+H-0.14,z-0.06,4.4,F+H-0.02,z+0.06)
  for(const x of [1.6,3.0]) box('ceil','teak',x,F+H-0.14,4.25,x+0.12,F+H-0.02,7.8)
  const cove=(x0,z0,x1,z1)=>{const y=F+H-0.05,t=0.025;box('ceil','glow',x0,y,z0,x1,y+0.02,z0+t);box('ceil','glow',x0,y,z1-t,x1,y+0.02,z1);box('ceil','glow',x0,y,z0,x0+t,y+0.02,z1);box('ceil','glow',x1-t,y,z0,x1,y+0.02,z1)}
  for(const q of ROOMS){ if(['porch','yard','sitout','wr','passage'].includes(q.id))continue
    const [x0,z0,x1,z1]=q.r, cx=(x0+x1)/2, cz=(z0+z1)/2; cove(x0+0.25,z0+0.25,x1-0.25,z1-0.25)
    lamp(cx,F+2.55,cz,q.id.startsWith('ens')?0.6:1)
    if(['living','master','bed2','bed3'].includes(q.id)){ // ceiling fan
      cyl('ceil','dark',cx,F+H-0.35,cz,0.02,0.02,0.33,8);cyl('ceil','walnut',cx,F+H-0.42,cz,0.11,0.11,0.08)
      for(let k=0;k<3;k++){const g=new THREE.BoxGeometry(0.62,0.012,0.13);g.translate(0.42,0,0);g.rotateY(k*2.094+0.4);g.translate(cx,F+H-0.39,cz);add('ceil','walnut',g)} }
  }
  lamp(5.05,F+2.7,3.8,0.5); lamp(-0.9,F+2.6,5.6,0.9); lamp(-3.7,2.7,6.8,0.9)

  /* ---------- roof ---------- */
  const hip=(x0,z0,x1,z1,y)=>{ const w=x1-x0,d=z1-z0,rise=Math.min(w,d)/2*0.5, alongX=w>d, h=Math.min(w,d)/2
    const A=[x0,y,z0],B=[x1,y,z0],C=[x1,y,z1],D=[x0,y,z1]
    const R1=alongX?[x0+h,y+rise,(z0+z1)/2]:[(x0+x1)/2,y+rise,z0+h], R2=alongX?[x1-h,y+rise,(z0+z1)/2]:[(x0+x1)/2,y+rise,z1-h]
    const faces=alongX?[[A,B,R2,R1],[C,D,R1,R2],[D,A,R1],[B,C,R2]]:[[D,A,R1,R2],[B,C,R2,R1],[A,B,R1],[C,D,R2]]
    for(const f of faces){ const v=f.length===4?[f[0],f[2],f[1],f[0],f[3],f[2]]:[f[0],f[2],f[1]]
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v.flat(),3));g.computeVertexNormals()
      const e0=new THREE.Vector3(...f[0]),e=new THREE.Vector3(...f[1]).sub(e0),len=e.length();e.normalize()
      const nrm=new THREE.Vector3().fromBufferAttribute(g.attributes.normal,0), up=new THREE.Vector3().crossVectors(nrm,e).normalize(); if(up.y<0)up.negate()
      const uv=[];const loc=v.map(p=>{const q=new THREE.Vector3(...p).sub(e0);return [q.dot(e),q.dot(up)]});loc.forEach(l=>uv.push(...l));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
      add('roof','roof',g,{uv:false})
      // rows of half-round tiles running down each slope
      const vmax=Math.max(...loc.map(l=>l[1])), top=f.slice(2).map(p=>{const q=new THREE.Vector3(...p).sub(e0);return [q.dot(e),q.dot(up)]})
      for(let s=0.14;s<len;s+=0.26){ const lo=Math.min(...top.map(t=>t[0])), hi=Math.max(...top.map(t=>t[0]))
        const l = s<lo? vmax*s/lo : s>hi? vmax*(len-s)/(len-hi) : vmax; if(l<0.15)continue
        const p0=e0.clone().addScaledVector(e,s).addScaledVector(nrm.y<0?nrm.clone().negate():nrm,0.012), dir=up.clone()
        const c=new THREE.CylinderGeometry(0.04,0.04,l,5,1,true); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir))
        const mid=p0.addScaledVector(dir,l/2); c.translate(mid.x,mid.y,mid.z); add('roof','rib',c) } }
    const bar=(p,q,r,m='ridge')=>{const a=new THREE.Vector3(...p),b=new THREE.Vector3(...q),dir=b.clone().sub(a),l=dir.length();const g=new THREE.CylinderGeometry(r,r,l,8)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));const c=a.add(b).multiplyScalar(.5);g.translate(c.x,c.y,c.z);add('roof',m,g)}
    bar(R1,R2,0.1); for(const [c,r] of alongX?[[A,R1],[D,R1],[B,R2],[C,R2]]:[[A,R1],[B,R1],[C,R2],[D,R2]]) bar(c,r,0.075)
    for(const [p,q] of [[A,B],[B,C],[C,D],[D,A]]) bar(p,q,0.06,'teak')
    box('roof','teak',x0+0.04,y-0.06,z0+0.04,x1-0.04,y-0.015,z1-0.04)
  }
  const ey=F+H+0.14
  hip(-0.9,-0.95,5.3,11.0,ey+0.02); hip(-2.75,7.1,4.9,12.3,ey); hip(3.8,-2.65,10.7,4.0,ey+0.06); hip(3.85,1.6,11.75,11.3,ey+0.1)
  box('roof','wallExt',-2.3,F+H-0.02,2.7,0.5,F+H+0.16,7.8); box('roof','teak',-2.2,F+H-0.06,2.8,0.4,F+H-0.02,7.7) // sit-out roof
  for(const [x,z] of [[-1.72,3.4],[-1.72,7.7]]){ box('walls','teak',x-0.08,F,z-0.08,x+0.08,F+H,z+0.08); box('walls','stone',x-0.13,F,z-0.13,x+0.13,F+0.45,z+0.13); solid(x-0.13,z-0.13,x+0.13,z+0.13) }

  /* ---------- car porch 3.4 x 5.6 ---------- */
  box('ground','paving',-5.4,0,4.0,-2.0,0.05,9.6)
  for(const [x,z] of [[-5.25,4.15],[-5.25,9.45],[-2.3,9.45],[-2.3,4.15]]){ const west=x<-4
    if(west||z>9){ box('walls','stone',x-0.15,0,z-0.15,x+0.15,1.1,z+0.15); box('walls','wallExt',x-0.1,1.1,z-0.1,x+0.1,3.0,z+0.1); solid(x-0.15,z-0.15,x+0.15,z+0.15) } }
  box('roof','wallExt',-5.55,3.0,3.85,-1.95,3.38,9.75); box('roof','teak',-5.35,2.95,4.05,-2.15,3.0,9.55)
  for(let z=4.5;z<9.3;z+=1.2) box('roof','glow',-3.75,2.935,z,-3.65,2.95,z+0.1)

  /* ---------- cars ---------- */
  const car=(cx,cz,paint)=>{ const b=(m,x0,y0,z0,x1,y1,z1,r)=>box('furn',m,cx+x0,y0,cz+z0,cx+x1,y1,cz+z1,r)
    b(paint,-0.9,0.35,-2.15,0.9,0.95,2.15,0.28); b('screen',-0.78,0.9,-0.85,0.78,1.42,1.15,0.3); b(paint,-0.74,1.38,-0.55,0.74,1.49,0.85,0.05)
    for(const x of [-0.82,0.82]) for(const z of [-1.4,1.4]){const g=new THREE.CylinderGeometry(0.34,0.34,0.24,20);g.rotateZ(Math.PI/2);g.translate(cx+x,0.36,cz+z);add('furn','tyre',g)
      const h=new THREE.CylinderGeometry(0.19,0.19,0.26,14);h.rotateZ(Math.PI/2);h.translate(cx+x,0.36,cz+z);add('furn','steel',h)}
    for(const x of [-0.6,0.35]){b('glow',x,0.68,-2.17,x+0.25,0.78,-2.13,0.01); b('flower',x,0.68,2.13,x+0.25,0.78,2.17,0.01)}
    solid(cx-0.95,cz-2.2,cx+0.95,cz+2.2,1.5) }
  car(-3.7,6.85,'carPaint')

  /* ---------- LIVING ---------- */
  fb('rug',0.6,0.6,3.5,3.2,0,0.012,0.004)
  const sofa=(x0,z0,x1,z1,back)=>{ fb('walnut',x0,z0,x1,z1,0.08,0.22); fb('fabric',x0,z0,x1,z1,0.22,0.43,0.08)
    if(back==='n'){fb('fabric',x0,z0,x1,z0+0.22,0.4,0.85,0.1); for(let x=x0+0.15;x<x1-0.5;x+=0.72){fb('fabric',x,z0+0.2,x+0.68,z0+0.42,0.43,0.74,0.1)} fb('olive',x0+0.3,z0+0.4,x0+0.72,z0+0.52,0.46,0.8,0.06); fb('olive',x1-0.75,z0+0.4,x1-0.33,z0+0.52,0.46,0.8,0.06); fb('fabric',x1-0.18,z0,x1,z1,0.3,0.62,0.08)}
    else {fb('fabric',x0,z0,x0+0.22,z1,0.4,0.85,0.1); for(let z=z0+0.1;z<z1-0.5;z+=0.66){fb('fabric',x0+0.2,z,x0+0.42,z+0.62,0.43,0.74,0.1)} fb('olive',x0+0.4,z0+0.25,x0+0.52,z0+0.68,0.46,0.8,0.06); fb('olive',x0+0.4,z1-0.75,x0+0.52,z1-0.32,0.46,0.8,0.06); fb('fabric',x0,z1-0.18,x1,z1,0.3,0.62,0.08)}
    solid(x0,z0,x1,z1,0.85) }
  sofa(1.1,0.12,3.45,1.05,'n'); sofa(0.1,0.55,1.03,2.85,'w')
  fb('walnut',1.8,1.55,2.65,2.6,0.34,0.42); for(const x of [1.85,2.54]) for(const z of [1.6,2.49]) fb('dark',x,z,x+0.06,z+0.06,0,0.34); solid(1.8,1.55,2.65,2.6,0.42)
  // TV wall
  fb('walnut',4.34,0.75,4.4,3.35,0,2.6,0.005); for(let z=0.8;z<3.3;z+=0.14) if(z<1.15||z>2.85) fb('teak',4.3,z,4.34,z+0.07,0.05,2.55,0.005)
  fb('teak',3.98,0.9,4.34,3.15,0.18,0.55); solid(3.98,0.75,4.4,3.35,0.6); fb('screen',4.29,1.3,4.33,2.75,0.95,1.77,0.005); fb('glow',4.31,1.25,4.34,2.8,1.86,1.88,0)
  cyl('furn','pot',4.13,F+0.55,3.0,0.07,0.05,0.16)
  fb('olive',3.95,3.4,4.35,3.72,0,0.4,0.12); solid(3.95,3.4,4.35,3.72,0.4)

  /* ---------- DINING ---------- */
  fb('walnut',1.7,5.65,3.4,6.6,0.72,0.78); for(const x of [1.8,3.22]) for(const z of [5.73,6.44]) fb('walnut',x,z,x+0.08,z+0.08,0,0.72); solid(1.7,5.65,3.4,6.6,0.8)
  const chair=(cx,cz,dx,dz,seat='fabric')=>{ fb('teak',cx-0.23,cz-0.23,cx+0.23,cz+0.23,0.4,0.45); fb(seat,cx-0.21,cz-0.21,cx+0.21,cz+0.21,0.45,0.5,0.03)
    for(const a of [-0.2,0.16]) for(const b of [-0.2,0.16]) fb('teak',cx+a,cz+b,cx+a+0.04,cz+b+0.04,0,0.4)
    const bx=cx-dx*0.21, bz=cz-dz*0.21; fb('teak',bx-(dz?0.22:0.025),bz-(dx?0.22:0.025),bx+(dz?0.22:0.025),bz+(dx?0.22:0.025),0.62,0.92,0.015)
    for(const s of [-0.19,0.19]) fb('teak',bx+(dz?s:0)-0.02,bz+(dx?s:0)-0.02,bx+(dz?s:0)+0.02,bz+(dx?s:0)+0.02,0.45,0.65); solid(cx-0.23,cz-0.23,cx+0.23,cz+0.23,0.9) }
  chair(2.15,5.42,0,1); chair(2.95,5.42,0,1); chair(2.15,6.83,0,-1); chair(2.95,6.83,0,-1); chair(1.46,6.12,1,0); chair(3.64,6.12,-1,0)
  cyl('furn','white',2.55,F+0.78,6.12,0.14,0.08,0.1)
  for(const x of [2.1,2.55,3.0]){ cyl('furn','dark',x,F+2.05,6.12,0.006,0.006,0.82,5); cyl('furn','walnut',x,F+1.88,6.12,0.05,0.14,0.18); cyl('furn','glow',x,F+1.865,6.12,0.11,0.11,0.015) }
  lamp(2.55,F+1.75,6.12,0.7)
  // crockery cabinet
  fb('teak',2.35,7.38,4.3,7.8,0,0.85); fb('granite',2.33,7.36,4.32,7.8,0.85,0.89,0.005); fb('walnut',2.35,7.6,4.3,7.8,1.3,2.25); fb('glass',2.4,7.57,4.25,7.59,1.35,2.2,0)
  for(let x=2.5;x<4.2;x+=0.28){cyl('furn','white',x,F+1.55,7.55,0.07,0.04,0.09,10);cyl('furn','white',x,F+1.9,7.55,0.04,0.04,0.14,10)} solid(2.35,7.38,4.3,7.8,2.2)

  /* ---------- KITCHEN ---------- */
  const counter=(x0,z0,x1,z1)=>{fb('cabinet',x0,z0,x1,z1,0.1,0.86,0.008); fb('dark',x0+0.04,z0+0.04,x1-0.04,z1-0.04,0,0.1); fb('granite',x0-0.015,z0-0.015,x1+0.015,z1+0.015,0.86,0.9,0.005); solid(x0,z0,x1,z1,0.9)}
  counter(-1.8,7.98,-1.2,11.35); counter(-1.2,10.75,1.05,11.35)
  for(let z=8.55;z<10.7;z+=0.55) fb('steel',-1.195,z-0.2,-1.175,z+0.02,0.74,0.76,0)
  for(let x=-0.75;x<1;x+=0.55) fb('steel',x-0.2,10.73,x+0.02,10.75,0.74,0.76,0)
  fb('screen',-1.2,8.75,-1.18,9.4,0.16,0.7,0.004); fb('steel',-1.175,8.8,-1.155,9.35,0.66,0.69,0)          // built-in oven
  fb('screen',-1.72,8.7,-1.25,9.45,0.9,0.915,0.003); for(const [x,z] of [[-1.6,8.88],[-1.36,8.88],[-1.6,9.27],[-1.36,9.27]]) cyl('furn','steel',x,F+0.915,z,0.08,0.08,0.008)
  fb('steel',-1.8,8.65,-1.32,9.5,1.65,1.82); fb('steel',-1.8,8.92,-1.55,9.23,1.82,3.0); fb('glow',-1.6,8.8,-1.45,9.35,1.645,1.652,0)    // chimney
  fb('teak',-1.8,7.98,-1.45,8.6,1.5,2.3); fb('teak',-1.8,9.55,-1.45,9.85,1.5,2.3); fb('teak',-1.8,10.65,-1.45,11.35,1.5,2.3); fb('teak',1.05,11.0,1.8,11.35,1.95,2.4)
  fb('steel',-0.55,10.82,0.35,11.25,0.9,0.912,0.003); for(const x of [-0.5,-0.08]) fb('dark',x,10.87,x+0.37,11.2,0.912,0.916,0)
  cyl('furn','steel',-0.1,F+0.9,11.27,0.018,0.018,0.3,8); fb('steel',-0.115,11.08,-0.085,11.28,1.18,1.2,0.005)
  fb('steel',1.1,10.65,1.78,11.33,0,1.9,0.04); fb('dark',1.13,10.63,1.16,10.65,0.7,1.6,0); fb('dark',1.1,10.645,1.78,10.65,1.2,1.215,0); solid(1.1,10.65,1.8,11.35,1.9)
  fb('glow',-1.45,9.9,-1.43,10.6,1.49,1.5,0); lamp(-0.8,F+1.45,9.6,0.4)

  /* ---------- UTILITY ---------- */
  counter(3.82,7.98,4.4,9.95); counter(3.82,10.62,4.4,11.33)
  fb('granite',3.8,9.95,4.4,10.62,0.86,0.9,0.005); fb('white',3.8,9.98,4.4,10.59,0,0.85,0.03); solid(3.8,9.95,4.4,10.62,0.9)
  {const r=new THREE.TorusGeometry(0.19,0.035,8,24);r.rotateY(Math.PI/2);r.translate(3.79,F+0.42,10.28);add('furn','steel',r);const g=new THREE.CircleGeometry(0.17,24);g.rotateY(-Math.PI/2);g.translate(3.785,F+0.42,10.28);add('furn','screen',g)}
  fb('steel',3.92,8.6,4.28,9.3,0.9,0.912,0.003); fb('dark',3.96,8.66,4.24,9.24,0.912,0.916,0); cyl('furn','steel',4.33,F+0.9,8.95,0.016,0.016,0.28,8); fb('steel',4.15,8.935,4.34,8.965,1.16,1.18,0.005)
  for(const y of [1.45,1.85,2.25]){fb('teak',4.1,8.0,4.4,11.3,y,y+0.035,0.005); for(let z=8.2;z<11.1;z+=0.42) cyl('furn',rnd()<.5?'white':rnd()<.5?'olive':'pot',4.24,F+y+0.035,z,0.08,0.08,0.14+rnd()*0.12,10)}

  /* ---------- BEDROOMS ---------- */
  const bed=(cx,z0,w,l)=>{ const x0=cx-w/2,x1=cx+w/2
    fb('walnut',x0-0.04,z0+0.05,x1+0.04,z0+l,0.12,0.3); for(const x of [x0,x1-0.08]) for(const z of [z0+0.1,z0+l-0.12]) fb('walnut',x,z,x+0.08,z+0.08,0,0.12)
    fb('linen',x0,z0+0.08,x1,z0+l-0.03,0.3,0.55,0.08); fb('fabric',x0-0.03,z0+0.75,x1+0.03,z0+l+0.01,0.42,0.58,0.06); fb('olive',x0-0.045,z0+l-0.6,x1+0.045,z0+l-0.15,0.5,0.6,0.04)
    for(const x of [x0+0.1,cx+0.05]) fb('linen',x,z0+0.14,x+w/2-0.15,z0+0.55,0.55,0.72,0.08)
    fb('walnut',x0-0.62,z0,x1+0.62,z0+0.06,0,1.5,0.01); fb('fabric',x0-0.05,z0+0.05,x1+0.05,z0+0.11,0.5,1.25,0.04); fb('glow',x0-0.55,z0+0.06,x1+0.55,z0+0.07,1.5,1.52,0)
    solid(x0-0.05,z0,x1+0.05,z0+l,0.6)
    for(const x of [x0-0.54,x1+0.08]){ fb('teak',x,z0+0.07,x+0.45,z0+0.47,0.1,0.52); solid(x,z0+0.07,x+0.45,z0+0.47,0.52); cyl('furn','walnut',x+0.22,F+0.52,z0+0.27,0.06,0.08,0.22); cyl('furn','glow',x+0.22,F+0.74,z0+0.27,0.09,0.13,0.2) }
    lamp(cx,F+1.15,z0+0.5,0.35)
    fb('rug',x0-0.35,z0+0.7,x1+0.35,z0+l+0.4,0,0.01,0.003) }
  // face = direction the doors open towards
  const wardrobe=(x0,z0,x1,z1,face)=>{ fb('teak',x0,z0,x1,z1,0,2.4,0.01); solid(x0,z0,x1,z1,2.4)
    const along=face==='e'||face==='w'?'z':'x', a=along==='z'?z0:x0, b=along==='z'?z1:x1, n=Math.max(1,Math.round((b-a)/0.55))
    for(let i=0;i<n;i++){const s=a+(b-a)*i/n+0.015, e=a+(b-a)*(i+1)/n-0.015, p={e:x1,w:x0-0.015,s:z1,n:z0-0.015}[face]
      if(along==='z'){fb('walnut',p,s,p+0.015,e,0.05,2.35,0.003); fb('steel',face==='e'?x1+0.015:x0-0.035,e-0.07,face==='e'?x1+0.035:x0-0.015,e-0.05,0.95,1.3,0)}
      else {fb('walnut',s,p,e,p+0.015,0.05,2.35,0.003); fb('steel',e-0.07,face==='s'?z1+0.015:z0-0.035,e-0.05,face==='s'?z1+0.035:z0-0.015,0.95,1.3,0)} } }
  const desk=(x0,x1,zWall)=>{ const z0=zWall-0.55; fb('teak',x0,z0,x1,zWall,0.72,0.76); for(const x of [x0+0.02,x1-0.06]) fb('teak',x,z0+0.04,x+0.04,zWall,0,0.72); solid(x0,z0,x1,zWall,0.76)
    const cx=(x0+x1)/2; fb('screen',cx-0.18,zWall-0.3,cx+0.18,zWall-0.05,0.76,0.775,0.003); fb('screen',cx-0.18,zWall-0.06,cx+0.18,zWall-0.04,0.775,1.02,0.003)
    fb('olive',x0+0.1,z0+0.15,x0+0.32,z0+0.45,0.76,0.82,0.005); cyl('furn','dark',x1-0.15,F+0.76,zWall-0.15,0.012,0.06,0.35,8); cyl('furn','glow',x1-0.15,F+1.1,zWall-0.15,0.04,0.08,0.09,12)
    fb('teak',x0,zWall-0.22,x1,zWall,1.55,1.59); for(let x=x0+0.1;x<x1-0.3;x+=0.07) fb(['olive','walnut','linen','pot'][rnd()*4|0],x,zWall-0.18,x+0.05,zWall-0.02,1.59,1.8+rnd()*0.08,0)
    chair(cx,z0-0.12,0,1,'olive') }
  bed(7.15,5.8,1.93,2.1)                       // master: king
  wardrobe(8.8,5.82,10.85,6.38,'s'); wardrobe(10.3,6.38,10.85,7.72,'w')
  // dressing mirror + stool on the west wall
  fb('walnut',4.55,7.4,4.95,8.3,0.68,0.74); fb('walnut',4.55,7.4,4.95,7.46,0,0.68); fb('walnut',4.55,8.24,4.95,8.3,0,0.68); solid(4.55,7.4,4.95,8.3,0.75)
  fb('walnut',4.55,7.55,4.59,8.15,0.82,1.95); fb('mirror',4.59,7.6,4.6,8.1,0.87,1.9,0); fb('olive',5.0,7.68,5.34,8.02,0,0.45,0.12)
  const armchair=(x0,z0)=>{ fb('fabric',x0,z0,x0+0.8,z0+0.8,0.15,0.42,0.1); fb('fabric',x0,z0+0.6,x0+0.8,z0+0.8,0.4,0.85,0.09); for(const x of [x0,x0+0.64]) fb('olive',x,z0+0.05,x+0.16,z0+0.75,0.38,0.62,0.07); solid(x0,z0,x0+0.8,z0+0.8,0.8) }
  armchair(4.65,8.9)
  bed(6.6,-1.7,1.53,2.05); wardrobe(4.56,-1.1,5.14,0.6,'e'); desk(6.1,7.5,1.9)
  bed(7.75,2.05,1.53,2.05); wardrobe(5.71,2.1,6.29,3.9,'e'); desk(7.0,8.4,5.65)
  // art and curtains
  const art=(x0,z0,x1,z1,y)=>{fb('walnut',x0,z0,x1,z1,y,y+0.7,0.005);const t=0.006;(x1-x0<z1-z0)?fb('rug',x0-t,z0+0.05,x1+t,z1-0.05,y+0.05,y+0.65,0):fb('rug',x0+0.05,z0-t,x1-0.05,z1+t,y+0.05,y+0.65,0)}
  art(4.55,5.95,4.57,6.75,1.45); art(1.0,7.77,1.0+0.001,7.78,1.4); art(4.36,5.6,4.39,6.7,1.3)
  const curtain=(x0,z0,x1,z1)=>{const ax=x1-x0>z1-z0,n=Math.round((ax?x1-x0:z1-z0)/0.07);for(let i=0;i<n;i++){const t=(i+.5)/n;cyl('furn','linen',ax?x0+(x1-x0)*t:x0+(i%2)*0.03,F+0.04,ax?z0+(i%2)*0.03:z0+(z1-z0)*t,0.042,0.05,2.45,7)}}
  curtain(0.35,0.06,0.8,0.1); curtain(3.7,0.06,4.15,0.1); curtain(5.2,9.73,5.75,9.76); curtain(8.0,9.73,8.55,9.76); curtain(5.05,-1.66,5.45,-1.63); curtain(7.25,-1.66,7.65,-1.63)

  /* ---------- BATHROOMS ---------- */
  const wc=(x,z,dx,dz)=>{ // back against wall, facing (dx,dz)
    const bx=(a,b,y0,y1,w,r)=>{const cx=x+dx*(a+b)/2,cz=z+dz*(a+b)/2,hx=dx?(b-a)/2:w/2,hz=dz?(b-a)/2:w/2;fb('white',cx-hx,cz-hz,cx+hx,cz+hz,y0,y1,r)}
    bx(0,0.18,0.4,0.85,0.42,0.04); bx(0.1,0.45,0,0.38,0.24,0.09); bx(0.16,0.66,0.3,0.44,0.38,0.14)
    solid(Math.min(x,x+dx*0.66)-(dz?0.2:0),Math.min(z,z+dz*0.66)-(dx?0.2:0),Math.max(x,x+dx*0.66)+(dz?0.2:0),Math.max(z,z+dz*0.66)+(dx?0.2:0),0.85) }
  const vanity=(x0,z0,x1,z1,wall)=>{ fb('walnut',x0,z0,x1,z1,0.35,0.8); fb('granite',x0-0.01,z0-0.01,x1+0.01,z1+0.01,0.8,0.84,0.004); solid(x0,z0,x1,z1,0.85)
    const cx=(x0+x1)/2,cz=(z0+z1)/2; fb('white',cx-0.17,cz-0.17,cx+0.17,cz+0.17,0.84,0.98,0.06); fb('greyTile',cx-0.12,cz-0.12,cx+0.12,cz+0.12,0.975,0.983,0)
    if(wall==='e'){cyl('furn','steel',x1-0.06,F+0.84,cz,0.015,0.015,0.3,8);fb('steel',x1-0.2,cz-0.012,x1-0.05,cz+0.012,1.12,1.14,0);fb('mirror',x1-0.015,z0+0.08,x1,z1-0.08,1.2,1.95,0);fb('glow',x1-0.02,z0+0.08,x1,z1-0.08,1.98,2.0,0)}
    else {cyl('furn','steel',cx,F+0.84,z1-0.06,0.015,0.015,0.3,8);fb('steel',cx-0.012,z1-0.2,cx+0.012,z1-0.05,1.12,1.14,0);fb('mirror',x0+0.08,z1-0.015,x1-0.08,z1,1.2,1.95,0);fb('glow',x0+0.08,z1-0.02,x1-0.08,z1,1.98,2.0,0)} }
  const shower=(x0,z0,x1,z1,zGlass,xg0,xg1,headX,headZ)=>{ fb('granite',x0,z0,x1,z1,0.001,0.008,0); box('glass','glass',xg0,F+0.02,zGlass,xg1,F+2.0,zGlass+0.015); fb('steel',xg0,zGlass,xg1,zGlass+0.02,2.0,2.03,0); solid(xg0,zGlass,xg1,zGlass+0.02,2)
    cyl('furn','steel',headX,F+1.0,headZ,0.016,0.016,1.15,8); cyl('furn','steel',headX,F+2.14,headZ,0.11,0.11,0.025); fb('steel',headX-0.04,headZ-0.04,headX+0.04,headZ+0.04,1.05,1.13,0.01) }
  // tiled dado on bathroom walls
  const dado=(id,skip)=>{const [x0,z0,x1,z1]=ROOMS.find(q=>q.id===id).r,t=0.008
    if(skip!=='n')fb('bathWall',x0,z0,x1,z0+t,0,1.5,0); if(skip!=='s')fb('bathWall',x0,z1-t,x1,z1,0,1.5,0); if(skip!=='e')fb('bathWall',x1-t,z0,x1,z1,0,1.5,0); if(skip!=='w')fb('bathWall',x0,z0,x0+t,z1,0,1.5,0)}
  dado('ens1','n'); dado('ens2','w'); dado('ens3','w')
  vanity(10.35,8.0,10.85,8.75,'e'); wc(10.85,9.15,-1,0); shower(8.9,9.6,10.85,10.4,9.55,8.9,9.9,10.75,10.1)
  shower(8.3,-1.7,9.8,-0.75,-0.75,8.3,8.95,9.7,-1.4); wc(9.8,-0.15,-1,0); vanity(9.3,0.45,9.8,1.15,'e')
  shower(9.45,2.05,10.85,2.95,2.95,9.45,10.05,10.75,2.3); wc(10.85,3.45,-1,0); vanity(10.0,4.55,10.75,5.0,'s')

  /* ---------- SIT-OUT & yard ---------- */
  const lounge=(cx,cz,face)=>{fb('teak',cx-0.32,cz-0.32,cx+0.32,cz+0.32,0.28,0.36);fb('linen',cx-0.28,cz-0.28,cx+0.28,cz+0.28,0.36,0.46,0.05);for(const a of [-0.3,0.25])for(const b of [-0.3,0.25])fb('teak',cx+a,cz+b,cx+a+0.05,cz+b+0.05,0,0.3)
    fb('teak',cx-0.32,cz+face*0.3-0.035,cx+0.32,cz+face*0.3+0.035,0.36,0.9);for(const x of [cx-0.34,cx+0.28])fb('teak',x,cz-0.3,x+0.06,cz+0.3,0.55,0.6);solid(cx-0.34,cz-0.35,cx+0.34,cz+0.35,0.9)}
  lounge(-0.35,5.9,-1); lounge(-0.35,7.25,1); cyl('furn','teak',-0.45,F,6.58,0.05,0.14,0.5); cyl('furn','walnut',-0.45,F+0.5,6.58,0.27,0.27,0.04,24); solid(-0.7,6.33,-0.2,6.83,0.55)
  fb('glow',0.42,4.4,0.45,4.95,2.55,2.58,0); fb('glow',-0.23,3.35,-0.2,3.5,1.9,2.2,0)
  box('ground','paving',2.1,0,11.55,4.7,0.04,12.9)
  for(const x of [2.15,4.6]) box('ground','steel',x,0,12.75,x+0.05,1.8,12.8); for(const z of [12.76]) box('ground','steel',2.15,1.75,z,4.65,1.78,z+0.03)

  /* ---------- plants ---------- */
  const leafGeo=(len,wid,droop)=>{const n=7,v=[];for(let i=0;i<n;i++){const p=(t)=>{const w=Math.sin(Math.PI*Math.min(.97,t*.9+.06))*wid/2;return [[t*len,-droop*t*t,-w],[t*len,-droop*t*t+w*0.35,0],[t*len,-droop*t*t,w]]}
      const a=p(i/n),b=p((i+1)/n);for(let k=0;k<2;k++)v.push(...a[k],...a[k+1],...b[k],...b[k],...a[k+1],...b[k+1])}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return g}
  const leaf=(layer,mat,x,y,z,len,wid,yaw,pitch,droop)=>{const g=leafGeo(len,wid,droop);g.rotateZ(pitch);g.rotateY(yaw);g.translate(x,y,z);add(layer,mat,g)}
  const shrub=(x,z,s=1,mat='leaf',y=0,layer='garden')=>{const n=11;for(let i=0;i<n;i++)leaf(layer,mat,x,y+0.08*s,z,(0.35+rnd()*0.3)*s,(0.13+rnd()*0.08)*s,i*6.28/n+rnd(),0.45+rnd()*0.9,(0.15+rnd()*0.2)*s)}
  const flowers=(x,z)=>{shrub(x,z,0.9,'leaf');for(let i=0;i<6;i++)leaf('garden','flower',x+rnd()*.3-.15,0.35+rnd()*.3,z+rnd()*.3-.15,0.16,0.09,rnd()*6,0.6,0.02)}
  // palm fronds built from many narrow leaflets
  const frond=(x,y,z,len,yaw,lift)=>{const n=13;for(let i=1;i<n;i++){const t=i/n, r=t*len, yy=y+Math.sin(lift)*r-t*t*len*0.55, px=x+Math.cos(yaw)*r*Math.cos(lift*.5), pz=z-Math.sin(yaw)*r*Math.cos(lift*.5)
      for(const s of [-1,1]) leaf('garden','palm',px,yy,pz,len*0.27*(1-t*0.55),0.09,yaw+s*0.95,-0.15,0.18)}
    for(let i=0;i<6;i++){const t=i/6,t2=(i+1)/6;const P=(t)=>new THREE.Vector3(x+Math.cos(yaw)*t*len*Math.cos(lift*.5),y+Math.sin(lift)*t*len-t*t*len*.55,z-Math.sin(yaw)*t*len*Math.cos(lift*.5));const a=P(t),b=P(t2),d=b.clone().sub(a)
      const g=new THREE.CylinderGeometry(0.018,0.025,d.length(),4);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);add('garden','palm',g)}}
  const coconut=(x,z,h,lean=0.6)=>{const n=10;let px=x;for(let i=0;i<n;i++){const t=(i+1)/n;const nx=x+lean*t*t;cyl('garden','trunk',(px+nx)/2,i*h/n,z,0.13-i*0.005,0.15-i*0.005,h/n+0.04,9);px=nx}
    for(let i=0;i<11;i++)frond(px,h,z,2.3+rnd()*0.6,i*0.571+rnd()*.3,0.2+rnd()*0.8);for(let i=0;i<5;i++){const g=new THREE.SphereGeometry(0.14,10,8);g.translate(px+Math.cos(i*1.3)*.2,h-.22,z+Math.sin(i*1.3)*.2);add('garden','coconut',g)} circles.push({x,z,r:0.22})}
  const areca=(x,z,h=2.6)=>{for(let k=0;k<4;k++){const ox=x+Math.cos(k*1.7)*0.18,oz=z+Math.sin(k*1.7)*0.18,hh=h*(0.6+k*0.13);cyl('garden','coconut',ox,0,oz,0.03,0.045,hh,6);for(let i=0;i<5;i++)frond(ox,hh,oz,0.95,i*1.256+k,0.9)}circles.push({x,z,r:0.3})}
  const tree=(x,z,s=1)=>{cyl('garden','trunk',x,0,z,0.1*s,0.16*s,1.7*s,9);for(let i=0;i<230;i++){const a=rnd()*6.28,e=Math.acos(2*rnd()-1),r=(0.55+rnd()*0.45)*1.15*s;leaf('garden',rnd()<.7?'leaf':'leaf2',x+Math.sin(e)*Math.cos(a)*r,2.1*s+Math.cos(e)*r*0.7,z+Math.sin(e)*Math.sin(a)*r,0.34*s,0.2*s,rnd()*6,rnd()*1.4-.7,0.06)}circles.push({x,z,r:0.25*s})}
  const rock=(x,z,r)=>{const g=new THREE.DodecahedronGeometry(r,0);g.scale(1.3,0.6,1);g.rotateY(rnd()*3);g.translate(x,r*0.3,z);add('garden','rock',g);circles.push({x,z,r:r*1.1})}
  // trees shown on the reference plan
  coconut(-11.0,13.5,5.6,0.9); coconut(12.7,-3.9,6.2,-0.6); tree(7.6,-4.7,0.95); tree(-12.1,14.9,0.55)
  // further palms
  coconut(13.0,14.6,5.4,-0.5); coconut(13.6,6.5,6.4,0.3); coconut(2.6,-4.2,4.8,0.3)
  for(const [x,z] of [[11.6,-4.9],[12.6,2.2],[-2.3,0.6],[12.9,11.2],[-8.6,13.9],[6.2,-3.9]]) areca(x,z,2.2+rnd())
  for(let i=1;i<8;i++){const a=PLOT[(i>=4?i:0)]; }
  // border planting just inside the boundary
  const inside=(x,z)=>{let c=false;for(let i=0,j=PLOT.length-1;i<PLOT.length;j=i++){const a=PLOT[i],b=PLOT[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
  for(let i=0;i<PLOT.length;i++){const a=PLOT[i],b=PLOT[(i+1)%PLOT.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L
    for(let s=0.6;s<L;s+=0.8){let x=a[0]+dx*s-dz*0.55,z=a[1]+dz*s+dx*0.55;if(!inside(x,z)){x=a[0]+dx*s+dz*0.55;z=a[1]+dz*s-dx*0.55}
      if(Math.hypot(x-GATE.c[0],z-GATE.c[1])<2.6)continue; rnd()<.16?flowers(x,z):shrub(x,z,0.8+rnd()*0.5,rnd()<.5?'leaf':'leaf2')}}
  // beds hugging the house
  for(const [x,z] of [[0.3,-0.75],[1.2,-0.8],[2.3,-0.75],[3.4,-0.8],[5.2,-2.4],[8.6,-2.45],[10.5,-1.0],[10.6,0.6],[11.6,3.0],[11.55,4.8],[11.6,6.6],[11.55,8.6],[11.5,10.3],[9.4,11.2],[8.0,10.7],[6.4,10.65],[5.0,10.8],[0.6,12.1],[-0.8,12.1],[-2.4,11.7],[-2.5,10.6],[-0.9,0.9],[-0.8,1.7],[-1.9,1.9]]) rnd()<.25?flowers(x,z):shrub(x,z,0.75+rnd()*0.45,rnd()<.5?'leaf':'leaf2')
  const potPlant=(x,z,y=F,s=0.75,layer='furn')=>{cyl(layer,'pot',x,y,z,0.17,0.12,0.36,14);shrub(x,z,s,'leaf',y+0.3,layer)}
  potPlant(4.05,0.38,F,0.85); potPlant(0.82,7.52,F,0.7); potPlant(-1.55,4.0); potPlant(-1.55,7.45); potPlant(0.2,4.6,F,0.6)
  rock(8.9,14.75,0.38); rock(9.5,14.9,0.26); rock(8.4,15.1,0.2)
  // garden bench and water bowl
  for(const x of [4.6,5.9]) box('garden','stone',x,0,14.3,x+0.2,0.4,14.75); box('garden','teak',4.5,0.4,14.3,6.2,0.47,14.75); box('garden','teak',4.5,0.6,14.72,6.2,0.95,14.78); solid(4.5,14.3,6.2,14.8,0.95)
  cyl('garden','stone',11.9,0,12.4,0.55,0.4,0.35,24); cyl('garden','mirror',11.9,0.34,12.4,0.47,0.47,0.02,24); circles.push({x:11.9,z:12.4,r:0.6}); for(let i=0;i<4;i++)leaf('garden','leaf2',11.9+rnd()*.3-.15,0.37,12.4+rnd()*.3-.15,0.2,0.18,rnd()*6,0,0)

  /* ---------- ground, road, boundary ---------- */
  const flat=(pts,y,mat,layer='ground')=>{const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],-p[1])));const g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);g.translate(0,y,0);add(layer,mat,g)}
  flat([[-60,-60],[60,-60],[60,60],[-60,60]],-0.06,'grass'); flat(PLOT,0,'grass')
  const road=new THREE.CatmullRomCurve3([[-30,15],[-18,13.2],[-12.6,8.2],[-7.2,0.6],[-2.6,-5.2],[2.2,-8.4],[9.8,-9.3],[18,-8.6],[30,-7.5]].map(p=>new THREE.Vector3(p[0],0,p[1])))
  const ribbon=(off0,off1,y,mat,t0=0,t1=1)=>{const v=[],n=140;const at=(t,o)=>{const p=road.getPoint(t),d=road.getTangent(t);return [p.x-d.z*o,y,p.z+d.x*o]}
    for(let i=0;i<n;i++){const a=t0+(t1-t0)*i/n,b=t0+(t1-t0)*(i+1)/n;const q=[at(a,off0),at(b,off0),at(b,off1),at(a,off1)];v.push(...q[0],...q[2],...q[1],...q[0],...q[3],...q[2])}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){const p=g.attributes.position.array;for(let i=0;i<p.length;i+=9)for(let k=0;k<3;k++){const t=p[i+3+k];p[i+3+k]=p[i+6+k];p[i+6+k]=t}g.computeVertexNormals()}add('ground',mat,g)}
  ribbon(-1.9,1.9,0.005,'road'); ribbon(-1.75,-1.65,0.012,'linen'); ribbon(1.65,1.75,0.012,'linen'); for(let t=0.02;t<0.98;t+=0.03)ribbon(-0.05,0.05,0.012,'linen',t,t+0.012)
  // drain channel with grate along the road side of the wall, and at the porch
  ribbon(1.95,2.25,0.008,'granite')
  for(let i=0;i<PLOT.length;i++){const a=PLOT[i],b=PLOT[(i+1)%PLOT.length]
    const seg=(p,q)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<0.05)return;const ang=Math.atan2(-(q[1]-p[1]),q[0]-p[0])
      for(const [m,y0,y1,t] of [['stone',0,0.75,0.22],['wallExt',0.75,1.35,0.16],['step',1.35,1.43,0.26]]){const g=new THREE.BoxGeometry(L+0.05,y1-y0,t);g.rotateY(ang);g.translate((p[0]+q[0])/2,(y0+y1)/2,(p[1]+q[1])/2);add('ground',m,g)}
      for(let s=0;s<=L;s+=0.2)circles.push({x:p[0]+(q[0]-p[0])*s/L,z:p[1]+(q[1]-p[1])*s/L,r:0.14})}
    if(i===7){seg(a,GATE.b);seg(GATE.a,b)} else seg(a,b)}
  for(const p of [GATE.a,GATE.b]){box('ground','stone',p[0]-0.28,0,p[1]-0.28,p[0]+0.28,2.0,p[1]+0.28);box('ground','step',p[0]-0.33,2,p[1]-0.33,p[0]+0.33,2.1,p[1]+0.33);box('ground','glow',p[0]-0.11,2.1,p[1]-0.11,p[0]+0.11,2.34,p[1]+0.11);box('ground','walnut',p[0]-0.15,2.34,p[1]-0.15,p[0]+0.15,2.39,p[1]+0.15);solid(p[0]-0.28,p[1]-0.28,p[0]+0.28,p[1]+0.28);lamp(p[0],2.3,p[1],0.7)}
  // driveway and second parking bay (grass-joint pavers)
  flat([[GATE.a[0],GATE.a[1]],[GATE.b[0],GATE.b[1]],[-6.0,3.4],[-5.4,4.0],[-5.4,9.6],[-6.1,12.9],[-9.0,12.9],[-9.0,7.6]],0.018,'paving')
  for(let z=7.9;z<12.7;z+=0.6)for(let x=-8.7;x<-6.3;x+=0.6)box('ground','step',x,0,z,x+0.48,0.03,z+0.48)
  box('ground','granite',-5.55,0,9.65,-1.95,0.022,9.8); for(let x=-5.5;x<-2;x+=0.12)box('ground','steel',x,0.022,9.66,x+0.03,0.028,9.79)
  // stepping stones: porch to sit-out, garden loop
  const path=(pts)=>{for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<L;s+=0.7){const x=a[0]+(b[0]-a[0])*s/L,z=a[1]+(b[1]-a[1])*s/L;box('ground','step',x-0.27,0,z-0.22,x+0.27,0.035,z+0.22,0.01)}}}
  path([[-5.6,2.9],[-3.8,2.6],[-2.0,2.6],[-1.2,2.5]]); path([[2.9,13.1],[3.2,13.6],[7.4,13.6],[10.4,13.0],[12.3,11.5],[12.5,7.5],[12.2,3.5]]); path([[2.4,13.6],[-1,13.4],[-4.5,12.6],[-5.9,11.4]])
  for(const [x,z] of [[-6.0,2.2],[-2.8,1.8],[0.9,13.0],[4.0,14.4],[7.0,12.6],[10.6,14.2],[12.0,9.6],[12.0,5.2],[-4.2,13.4],[1.5,-2.4],[11.4,-2.2],[-5.9,10.3]]){cyl('ground','dark',x,0,z,0.025,0.025,0.4,8);cyl('ground','glow',x,0.4,z,0.07,0.07,0.09,10);cyl('ground','dark',x,0.49,z,0.11,0.11,0.025,12);circles.push({x,z,r:0.08})}
  lamp(7,0.8,13,0.6); lamp(-4.5,0.8,2.2,0.6); lamp(12,0.8,6,0.5)
  // paddy-green backdrop palms beyond the road
  for(let i=0;i<26;i++){const a=i/26*6.28+rnd()*.2,r=27+rnd()*9;coconut(Math.cos(a)*r,Math.sin(a)*r+3,4.5+rnd()*3,rnd()-.5)}

  /* ---------- merge ---------- */
  const groups={}
  for(const [layer,mats] of Object.entries(layers)){ const grp=new THREE.Group();grp.name=layer
    for(const [name,list] of Object.entries(mats)){ for(const g of list){for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k)}
      const merged=mergeGeometries(list,false); const mesh=new THREE.Mesh(merged,M[name])
      mesh.castShadow=!['glass','glow','cap'].includes(name)&&layer!=='caps'; mesh.receiveShadow=!['glow','cap','glass'].includes(name); grp.add(mesh); list.forEach(g=>g.dispose()) }
    groups[layer]=grp }
  return {groups,colliders,circles,lamps}
}
