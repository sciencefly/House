import { useSyncExternalStore } from 'react'
let state={view:'walk',roof:true,time:'sunset',stop:0,visited:[0],fly:false,started:false,near:null,doors:{},travelling:false,here:'Western entry gate',hereDims:'Opening 3.4 m (estimated)'}
const subs=new Set()
export const get=()=>state
export const set=(p)=>{state={...state,...(typeof p==='function'?p(state):p)};subs.forEach(f=>f())}
export const useStore=(sel)=>useSyncExternalStore(f=>(subs.add(f),()=>subs.delete(f)),()=>sel(state))
// mutable per-frame data shared between the scene and the interface
export const live={x:-11.05,z:4.7,yaw:Math.atan2(-6.55,-3.6),pitch:0.04,y:0,vy:0,fov:70,route:null,joy:[0,0],keys:{},reset:0,snap:false}
