import { FLOOR, ROOMS, NODES, EDGES, DOORS, GATE, STOPS, dimsOf } from './plan.js'
import { get, set, live } from './store.js'
export const RADIUS=0.19, EYE=1.6

const inRect=(x,z,r,p=0)=>x>r[0]-p&&x<r[2]+p&&z>r[1]-p&&z<r[3]+p
export function floorAt(x,z){
  if(inRect(x,z,[-1.86,3.26,0.48,7.82])) return FLOOR
  if(x>-0.2&&x<11.05&&ROOMS.some(q=>q.id!=='porch'&&q.id!=='yard'&&inRect(x,z,q.r,0.17))) return FLOOR
  if(inRect(x,z,[-2.0,7.9,4.55,11.55])) return FLOOR
  if(inRect(x,z,[-2.46,3.3,-1.86,6.2])) return x>-2.16?0.3:0.15
  if(inRect(x,z,[-1.86,2.66,-0.2,3.26])) return z>2.96?0.3:0.15
  if(inRect(x,z,[2.2,11.55,3.6,12.17])) return z<11.87?0.3:0.15
  return 0
}
export function doorBox(d){
  const [hx,hz]=d.hinge,[dx,dz]=d.dir, ex=hx+dx*d.w, ez=hz+dz*d.w
  return {x0:Math.min(hx,ex)-(dz?0.04:0),x1:Math.max(hx,ex)+(dz?0.04:0),z0:Math.min(hz,ez)-(dx?0.04:0),z1:Math.max(hz,ez)+(dx?0.04:0)}
}
const gateBlocks=(x,z,r)=>{const [ax,az]=GATE.a,[bx,bz]=GATE.b,dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-ax-dx*t,z-az-dz*t)<r+0.06}
export function blocked(world,x,z,doors,r=RADIUS){
  for(const c of world.colliders){const px=Math.max(c.x0,Math.min(x,c.x1)),pz=Math.max(c.z0,Math.min(z,c.z1));if((x-px)**2+(z-pz)**2<r*r)return true}
  for(const d of DOORS){if(doors[d.id])continue;const c=doorBox(d),px=Math.max(c.x0,Math.min(x,c.x1)),pz=Math.max(c.z0,Math.min(z,c.z1));if((x-px)**2+(z-pz)**2<r*r)return true}
  for(const c of world.circles) if(Math.abs(c.x-x)<1&&Math.abs(c.z-z)<1&&Math.hypot(c.x-x,c.z-z)<c.r+r) return true
  if(!doors.gate&&gateBlocks(x,z,r))return true
  return Math.hypot(x-2,z-3)>30
}
// shortest path on the waypoint graph
function route(from,to){
  const adj={};for(const [a,b] of EDGES){const l=Math.hypot(NODES[a][0]-NODES[b][0],NODES[a][1]-NODES[b][1]);(adj[a]??=[]).push([b,l]);(adj[b]??=[]).push([a,l])}
  const dist={[from]:0},prev={},todo=new Set([from])
  while(todo.size){let u=[...todo].reduce((a,b)=>dist[a]<=dist[b]?a:b);todo.delete(u);if(u===to)break
    for(const [v,l] of adj[u]||[]) if(dist[u]+l<(dist[v]??1e9)){dist[v]=dist[u]+l;prev[v]=u;todo.add(v)}}
  const p=[to];while(prev[p[0]])p.unshift(prev[p[0]]);return p
}
const clearLine=(world,a,b)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),all=Object.fromEntries([...DOORS.map(d=>[d.id,true]),['gate',true]])
  for(let s=0;s<=L;s+=0.08){const t=L?s/L:0;if(blocked(world,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,all,0.15))return false}return true}
export const yawTo=(x,z,tx,tz)=>Math.atan2(-(tx-x),-(tz-z))

export function goStop(i,world,{instant=false}={}){
  const s=STOPS[i]; set(q=>({stop:i,started:true,visited:q.visited.includes(i)?q.visited:[...q.visited,i],here:s.name,hereDims:s.dims??dimsOf(s.id)}))
  if(!s.node){live.route=null;set({view:'orbit',travelling:false,roof:true});live.reset++;return}
  const p=NODES[s.node], end={yaw:yawTo(p[0],p[1],s.look[0],s.look[1]),pitch:s.id.startsWith('ens')?-0.45:s.id==='utility'?-0.35:-0.1}
  const was=get().view; set({view:'walk'}); live.fly=false; set({fly:false})
  const teleport=()=>{live.x=p[0];live.z=p[1];live.y=floorAt(p[0],p[1]);live.yaw=end.yaw;live.pitch=end.pitch;live.route=null;set({travelling:false})
    set(q=>({doors:{...q.doors,...(s.id==='gate'?{}:{gate:true})}}))}
  if(instant||was!=='walk')return teleport()
  // start from the nearest waypoint that can be reached in a straight line
  const near=Object.keys(NODES).filter(k=>clearLine(world,[live.x,live.z],NODES[k])).sort((a,b)=>Math.hypot(NODES[a][0]-live.x,NODES[a][1]-live.z)-Math.hypot(NODES[b][0]-live.x,NODES[b][1]-live.z))[0]
  if(!near)return teleport()
  live.route={pts:route(near,s.node).map(k=>NODES[k]),end}; set({travelling:true})
}
// used by the automated check: every guided leg must be walkable
export function checkRoutes(world){const bad=[];for(const [a,b] of EDGES) if(!clearLine(world,NODES[a],NODES[b])) bad.push(a+'-'+b);return bad}
