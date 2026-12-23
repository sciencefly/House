// All units are metres. x = east, z = south (so north is -z, the top of the plan).
export const FLOOR = 0.45        // raised plinth
export const H = 3.0             // wall height (estimated)
export const PLOT = [[-13.85,15.98],[9.05,16.05],[10.56,16.83],[14.15,17.11],[14.84,-5.88],[9.82,-6.75],[1.78,-5.71],[-2.05,-2.66],[-12.69,12.10],[-13.67,11.88]]
export const PLOT_EDGES = [22.9,1.7,3.6,23.0,5.1,8.1,4.9,18.2,1.0,4.1]
export const PLOT_AREA = 489.70

// Room rectangles [x0,z0,x1,z1]. `exact` = dimensions supplied by the owner.
export const ROOMS = [
  {id:'living',name:'Living room',r:[0,0,4.4,4.2],exact:true,floor:'ivory'},
  {id:'dining',name:'Dining room',r:[0.6,4.2,4.4,7.8],exact:true,floor:'ivory'},
  {id:'kitchen',name:'Closed kitchen',r:[-1.8,7.95,1.8,11.35],exact:true,floor:'ivory'},
  {id:'utility',name:'Utility / work kitchen',r:[1.95,7.95,4.4,11.35],floor:'greyTile'},
  {id:'passage',name:'Passage',r:[4.55,2.05,5.55,5.65],floor:'ivory'},
  {id:'master',name:'Master bedroom',r:[4.55,5.8,8.75,9.8],exact:true,floor:'ivory'},
  {id:'wr',name:'Wardrobe (WR)',r:[8.75,5.8,10.85,7.75],floor:'ivory'},
  {id:'ens1',name:'Master en-suite',r:[8.9,7.9,10.85,10.4],floor:'greyTile'},
  {id:'bed2',name:'Bedroom 2',r:[4.55,-1.7,8.15,1.9],exact:true,floor:'ivory'},
  {id:'ens2',name:'Bedroom 2 en-suite',r:[8.3,-1.7,9.8,1.4],floor:'greyTile'},
  {id:'bed3',name:'Bedroom 3',r:[5.7,2.05,9.3,5.65],exact:true,floor:'ivory'},
  {id:'ens3',name:'Bedroom 3 en-suite',r:[9.45,2.05,10.85,5.0],floor:'greyTile'},
  {id:'sitout',name:'Sit-out',r:[-1.8,3.3,0.45,7.8],floor:'stoneFloor',poly:[[-1.8,3.3],[-0.2,3.3],[-0.2,4.35],[0.45,4.35],[0.45,7.8],[-1.8,7.8]]},
  {id:'porch',name:'Car porch',r:[-5.4,4.0,-2.0,9.6],exact:true},
  {id:'yard',name:'Service yard',r:[2.1,11.55,4.7,12.9]},
]
export const dimsOf = (id) => {
  const o = ROOMS.find(q=>q.id===id); if(!o) return ''
  const w=o.r[2]-o.r[0], d=o.r[3]-o.r[1]
  return `${w.toFixed(1)} × ${d.toFixed(1)} m${o.exact?'':' (estimated)'}`
}

// Walls: rectangles [x0,z0,x1,z1]; ext = exterior. Openings are given along the wall's long axis.
const W=(a,ext,o=[])=>({r:a,ext,o})
const door=(a,b,id)=>({a,b,sill:0,head:2.2,kind:'door',id})
const win=(a,b,sill=0.75,head=2.35)=>({a,b,sill,head,kind:'window'})
const open=(a,b,head=2.6)=>({a,b,sill:0,head,kind:'open'})
export const WALLS = [
  W([-0.2,-0.2,4.55,0],true,[win(0.8,3.7,0.6)]),
  W([-0.2,0,0,4.2],true,[win(0.55,2.75,0.6),door(3.2,4.2,'main')]),
  W([-0.2,4.2,0.6,4.35],true),
  W([0.45,4.35,0.6,7.8],true,[win(5.0,7.2,0.6)]),
  W([-2.0,7.8,4.4,7.95],false,[door(0.9,1.8,'kitchen')]),
  W([4.4,-1.9,4.55,11.35],false,[open(3.75,5.1)]),
  W([-2.0,7.95,-1.8,11.35],true,[win(9.9,10.6,1.3)]),
  W([-2.0,11.35,4.55,11.55],true,[win(-1.0,1.0,1.1),win(2.05,2.35,1.0),door(2.45,3.35,'yard'),win(3.45,4.15,1.0)]),
  W([1.8,7.95,1.95,11.35],false,[door(8.25,9.15,'utility')]),
  W([4.55,-1.9,9.95,-1.7],true,[win(5.45,7.25),win(8.6,9.5,1.6)]),
  W([4.55,1.9,9.95,2.05],false,[door(4.65,5.5,'bed2'),win(9.5,9.8,1.6)]),
  W([8.15,-1.7,8.3,1.9],false,[door(0.4,1.25,'ens2')]),
  W([9.8,-1.7,9.95,1.9],true),
  W([8.3,1.4,9.8,1.55],false),
  W([9.95,1.9,11.05,2.05],true,[win(10.0,10.75,1.6)]),
  W([5.55,2.05,5.7,5.65],false,[door(4.45,5.35,'bed3')]),
  W([9.3,2.05,9.45,5.65],false,[door(3.95,4.8,'ens3')]),
  W([9.45,5.0,10.85,5.15],false),
  W([10.85,2.05,11.05,10.4],true,[win(2.9,3.9,1.5),win(6.9,7.4,1.5)]),
  W([4.55,5.65,10.85,5.8],false,[door(4.62,5.52,'master')]),
  W([4.55,9.8,8.75,10.0],true,[win(5.75,8.0,0.75)]),
  W([8.9,7.75,10.85,7.9],false,[door(9.05,9.9,'ens1')]),
  W([8.75,7.75,8.9,10.4],true),
  W([8.75,10.4,11.05,10.6],true,[win(9.45,10.35,1.6)]),
]
// Hinge position, leaf direction and swing sign for each door.
export const DOORS = [
  {id:'main',name:'Front door',hinge:[-0.1,4.2],dir:[0,-1],w:1.0,swing:-1},
  {id:'kitchen',name:'Kitchen door',hinge:[1.8,7.875],dir:[-1,0],w:0.9,swing:-1},
  {id:'utility',name:'Utility door',hinge:[1.875,8.25],dir:[0,1],w:0.9,swing:1},
  {id:'yard',name:'Service yard door',hinge:[2.45,11.45],dir:[1,0],w:0.9,swing:1},
  {id:'bed2',name:'Bedroom 2 door',hinge:[5.5,1.975],dir:[-1,0],w:0.85,swing:1},
  {id:'ens2',name:'En-suite door',hinge:[8.225,1.25],dir:[0,-1],w:0.85,swing:1},
  {id:'bed3',name:'Bedroom 3 door',hinge:[5.625,5.35],dir:[0,-1],w:0.9,swing:1},
  {id:'ens3',name:'En-suite door',hinge:[9.375,4.8],dir:[0,-1],w:0.85,swing:1},
  {id:'master',name:'Master bedroom door',hinge:[4.62,5.725],dir:[1,0],w:0.9,swing:1},
  {id:'ens1',name:'En-suite door',hinge:[9.9,7.825],dir:[-1,0],w:0.85,swing:-1},
]
// Gate on the western part of the north-west boundary.
export const GATE = (()=>{const a=PLOT[7],b=PLOT[8],L=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(a[0]-b[0])/L,(a[1]-b[1])/L]
  const c=[-8.62,6.45],w=3.4; return {c,d,n:[-0.811,-0.585],w,a:[c[0]-d[0]*w/2,c[1]-d[1]*w/2],b:[c[0]+d[0]*w/2,c[1]+d[1]*w/2]}})()

// Waypoint graph used by guided walking.
export const NODES = {
  gateOut:[-11.05,4.7], gateIn:[-7.5,7.1], drive:[-6.0,4.1], porchN:[-3.7,2.7], sitN:[-1.1,2.7], sit:[-1.1,4.9],
  doorOut:[-0.8,3.7], doorIn:[0.72,3.6], living:[1.55,3.45], lmid:[2.6,4.6], dining:[0.98,5.1], kOut:[1.12,7.25], kIn:[1.35,8.6], kitchen:[0.3,9.2],
  uk:[1.35,8.7], ukIn:[2.45,8.7], utility:[2.9,9.7], yIn:[2.9,10.9], yOut:[2.9,12.3],
  pas:[3.9,4.45], pas2:[5.05,4.45], mOut:[5.07,5.2], mIn:[5.07,6.4], master:[5.35,8.5], mf2:[8.45,8.35], mFoot:[8.45,7.3], wr:[9.45,7.1], e1d:[9.45,7.82], ens1:[9.5,8.6],
  b2Out:[5.07,2.5], b2In:[5.07,1.2], bed2:[5.45,0.8], e2a:[7.8,0.82], ens2:[8.85,0.7],
  b3a:[5.1,4.9], b3In:[6.15,4.9], bed3:[6.45,4.6], e3a:[8.9,4.4], ens3:[9.95,4.35],
  g1:[2.9,13.7], garden:[7.5,13.8], g3:[12.6,13.2],
}
export const EDGES = 'gateOut-gateIn gateIn-drive drive-porchN porchN-sitN sitN-sit sitN-doorOut sit-doorOut doorOut-doorIn doorIn-living living-lmid doorIn-dining dining-lmid dining-kOut kOut-kIn kIn-kitchen kIn-uk kitchen-uk uk-ukIn ukIn-utility utility-yIn yIn-yOut yOut-g1 g1-garden garden-g3 lmid-pas living-pas pas-pas2 pas2-mOut mOut-mIn mIn-master master-mf2 mf2-mFoot mFoot-wr wr-e1d e1d-ens1 pas2-b2Out b2Out-b2In b2In-bed2 bed2-e2a e2a-ens2 pas2-b3a b3a-b3In b3In-bed3 bed3-e3a e3a-ens3'.split(' ').map(s=>s.split('-'))

// Guided walkthrough, in the requested order. pos = standing point, look = what you face.
export const STOPS = [
  {id:'gate',name:'Western entry gate',node:'gateOut',look:[-4.5,8.3],dims:'Opening 3.4 m (estimated)'},
  {id:'porch',name:'Driveway and car porch',node:'drive',look:[-3.2,7],dims:'Porch 3.4 × 5.6 m'},
  {id:'sitout',name:'Sit-out',node:'sit',look:[-0.9,7.4]},
  {id:'living',name:'Living room',node:'living',look:[2.6,0.6]},
  {id:'dining',name:'Dining room',node:'dining',look:[3.4,6.9]},
  {id:'kitchen',name:'Closed kitchen',node:'kitchen',look:[-1.0,10.8]},
  {id:'utility',name:'Utility / work kitchen',node:'ukIn',look:[4.1,10.6]},
  {id:'master',name:'Master bedroom',node:'master',look:[8.2,6.6]},
  {id:'ens1',name:'Master en-suite',node:'ens1',look:[10.9,9.0]},
  {id:'bed2',name:'Bedroom 2',node:'bed2',look:[7.3,-0.8]},
  {id:'ens2',name:'Bedroom 2 en-suite',node:'ens2',look:[9.7,0.1]},
  {id:'bed3',name:'Bedroom 3',node:'bed3',look:[8.2,3.0]},
  {id:'ens3',name:'Bedroom 3 en-suite',node:'ens3',look:[10.6,3.4]},
  {id:'garden',name:'Surrounding garden',node:'garden',look:[2,11],dims:`Plot ${PLOT_AREA.toFixed(2)} m²`},
  {id:'exterior',name:'Full exterior view',node:null,dims:`Plot ${PLOT_AREA.toFixed(2)} m²`},
]
