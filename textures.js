import * as THREE from 'three'
let seed=7; export const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
function tex(draw, size=512, scale=1){
  const c=document.createElement('canvas'); c.width=c.height=size; const g=c.getContext('2d'); draw(g,size)
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.colorSpace=THREE.SRGBColorSpace
  t.anisotropy=8; t.repeat.set(scale,scale); return t
}
const speckle=(g,s,n,a,r=2)=>{for(let i=0;i<n;i++){g.fillStyle=rnd()<.5?`rgba(0,0,0,${a*rnd()})`:`rgba(255,255,255,${a*rnd()})`;g.fillRect(rnd()*s,rnd()*s,1+rnd()*r,1+rnd()*r)}}
const wood=(base,dark)=>(g,s)=>{g.fillStyle=base;g.fillRect(0,0,s,s)
  for(let i=0;i<170;i++){g.strokeStyle=dark;g.globalAlpha=.08+rnd()*.3;g.lineWidth=1+rnd()*3;const x=rnd()*s;g.beginPath();g.moveTo(x,0)
    g.bezierCurveTo(x+rnd()*24-12,s*.33,x+rnd()*24-12,s*.66,x,s);g.stroke()} g.globalAlpha=1
  g.fillStyle='rgba(0,0,0,.25)';for(let x=0;x<s;x+=128)g.fillRect(x,0,2,s)}
const tiles=(base,grout,n,v=.05)=>(g,s)=>{const t=s/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){g.fillStyle=base;g.fillRect(i*t,j*t,t,t);g.fillStyle=rnd()<.5?`rgba(60,40,20,${rnd()*v})`:`rgba(255,245,225,${rnd()*v})`;g.fillRect(i*t,j*t,t,t)}
  speckle(g,s,2500,.08);g.strokeStyle=grout;g.lineWidth=2;for(let i=0;i<=n;i++){g.beginPath();g.moveTo(i*t,0);g.lineTo(i*t,s);g.moveTo(0,i*t);g.lineTo(s,i*t);g.stroke()}}
const stone=(g,s)=>{g.fillStyle='#4f3a2c';g.fillRect(0,0,s,s);let y=0;while(y<s){const h=44+rnd()*30;let x=-rnd()*60;while(x<s){const w=70+rnd()*90
  g.fillStyle=`hsl(${18+rnd()*14},${26+rnd()*20}%,${34+rnd()*18}%)`;g.beginPath();g.roundRect(x+2,y+2,w-4,h-4,7);g.fill();x+=w}y+=h} speckle(g,s,7000,.22,3)}
export function makeMaterials(){
  const M=(o)=>new THREE.MeshStandardMaterial(o)
  const m={
    wallExt:M({map:tex((g,s)=>{g.fillStyle='#f3ebdc';g.fillRect(0,0,s,s);speckle(g,s,6000,.05)},256,.5),roughness:.92}),
    wallInt:M({color:'#efe8da',roughness:.95}), ceiling:M({color:'#f6f1e6',roughness:1}),
    teak:M({map:tex(wood('#a5662f','#4a240c'),512,.8),roughness:.45}),
    walnut:M({map:tex(wood('#6a4027','#22100a'),512,.8),roughness:.4}),
    stone:M({map:tex(stone,512,.6),roughness:.95}),
    ivory:M({map:tex(tiles('#e8dcc4','#cbbd9f',4),512,.42),roughness:.22,metalness:.05}),
    greyTile:M({map:tex(tiles('#a9a9a4','#80807b',4,.08),512,.8),roughness:.35}),
    bathWall:M({map:tex(tiles('#d9d4c8','#b5afa2',4),512,.8),roughness:.3}),
    stoneFloor:M({map:tex(tiles('#c8ab88','#937a5f',3,.18),512,.55),roughness:.55}),
    paving:M({map:tex(tiles('#a89c8c','#6f6559',6,.2),512,.45),roughness:.85}),
    step:M({color:'#8f8579',map:tex(tiles('#bdb3a3','#8a8172',2,.12),256,.6),roughness:.75}),
    grass:M({map:tex((g,s)=>{g.fillStyle='#4c6b27';g.fillRect(0,0,s,s);for(let i=0;i<14000;i++){g.fillStyle=`hsl(${72+rnd()*40},${38+rnd()*30}%,${18+rnd()*26}%)`;g.fillRect(rnd()*s,rnd()*s,2,3+rnd()*5)}},512,.33),roughness:1}),
    soil:M({color:'#4a3322',roughness:1}),
    road:M({map:tex((g,s)=>{g.fillStyle='#55555a';g.fillRect(0,0,s,s);speckle(g,s,16000,.3)},512,.3),roughness:.95}),
    roof:M({map:tex((g,s)=>{for(let y=0;y<8;y++)for(let x=0;x<8;x++){g.fillStyle=`hsl(${11+rnd()*9},${54+rnd()*14}%,${31+rnd()*13}%)`;g.fillRect(x*64,y*64,64,64);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(x*64,y*64+55,64,9);g.fillRect(x*64,y*64,4,64)}speckle(g,s,5000,.18)},512,.55),roughness:.75,side:THREE.DoubleSide}),
    ridge:M({color:'#8f3f26',roughness:.7}), rib:M({color:'#a44d2d',roughness:.72}),
    granite:M({map:tex((g,s)=>{g.fillStyle='#26262a';g.fillRect(0,0,s,s);speckle(g,s,9000,.35)},256,1),roughness:.15,metalness:.1}),
    cabinet:M({color:'#e9e2d2',roughness:.35}),
    fabric:M({map:tex((g,s)=>{g.fillStyle='#d8cbb2';g.fillRect(0,0,s,s);speckle(g,s,9000,.14,1)},256,2),roughness:1}),
    linen:M({color:'#f4f0e6',roughness:.95}), olive:M({color:'#76803a',roughness:.95}),
    rug:M({map:tex((g,s)=>{g.fillStyle='#c4b291';g.fillRect(0,0,s,s);g.strokeStyle='#8d7a5a';g.lineWidth=14;g.strokeRect(26,26,s-52,s-52);speckle(g,s,9000,.2)},256,1),roughness:1}),
    dark:M({color:'#1d1b19',roughness:.4,metalness:.3}), frame:M({color:'#4b2c18',roughness:.5}),
    steel:M({color:'#c3c7c9',roughness:.25,metalness:.85}), white:M({color:'#fbfbf8',roughness:.12}),
    carPaint:M({color:'#e9ebee',roughness:.18,metalness:.55}), tyre:M({color:'#151515',roughness:.85}),
    glass:new THREE.MeshPhysicalMaterial({color:'#a9cdd4',roughness:.03,metalness:.1,transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:2}),
    mirror:M({color:'#dfe8ea',roughness:.03,metalness:1}), screen:M({color:'#07090b',roughness:.08,metalness:.5}),
    trunk:M({color:'#7a6650',roughness:1}), palm:M({color:'#3f6b22',roughness:.8,side:THREE.DoubleSide}),
    leaf:M({color:'#2f5c25',roughness:.75,side:THREE.DoubleSide}), leaf2:M({color:'#628a2b',roughness:.75,side:THREE.DoubleSide}),
    flower:M({color:'#c4321f',roughness:.7,side:THREE.DoubleSide}), pot:M({color:'#a75a37',roughness:.85}),
    rock:M({color:'#8b8478',roughness:1,flatShading:true}), coconut:M({color:'#6c7a26',roughness:.8}),
    glow:M({color:'#fff2d8',emissive:'#ffb65c',emissiveIntensity:1.6}),
    cap:new THREE.MeshBasicMaterial({color:'#3a2a20'}),
  }
  return m
}
