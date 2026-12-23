import { createRoot } from 'react-dom/client'
import { Component, useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { makeMaterials } from './textures.js'
import { buildWorld } from './build.js'
import Scene from './scene.jsx'
import UI from './ui.jsx'
import { goStop, checkRoutes, blocked } from './walk.js'
import { get, set, live } from './store.js'
import './styles.css'

class Guard extends Component{ state={e:null}; static getDerivedStateFromError(e){return{e}}
  render(){return this.state.e?<div className="loading">This device could not start 3D graphics. Try a current version of Chrome, Edge or Safari with hardware acceleration on.</div>:this.props.children} }

function App(){
  const [M,world]=useMemo(()=>{const M=makeMaterials();return [M,buildWorld(M)]},[])
  const [quality,setQuality]=useState(()=>matchMedia('(pointer:coarse)').matches?'light':'high')
  useEffect(()=>{window.__home={goStop:(i,o)=>goStop(i,world,o),set,get,live,checkRoutes:()=>checkRoutes(world),blocked:(x,z,d={})=>blocked(world,x,z,d)}},[world])
  return <>
    <Canvas shadows="soft" dpr={[1,quality==='high'?1.6:1.4]} camera={{fov:70,position:[-11.05,1.6,4.7]}} gl={{antialias:true,powerPreference:'high-performance',toneMapping:THREE.ACESFilmicToneMapping}}>
      <Scene world={world} M={M} quality={quality}/>
    </Canvas>
    <UI world={world} quality={quality} setQuality={setQuality}/>
  </>
}
createRoot(document.getElementById('root')).render(<Guard><App/></Guard>)
