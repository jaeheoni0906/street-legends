import * as T from 'three';

type P = [number,number];
type Road = { points:P[]; width:number; lanes:number };
const cityZ=[-320,-160,0,160,320];
const cityX=[-360,-240,-120,0];
export const coast:P[]=[[0,320],[220,320],[238,228],[227,135],[246,44],[234,-44],[244,-145],[225,-237],[220,-320],[0,-320]];
const mountain:P[]=[[-360,-320],[-447,-350],[-520,-310],[-571,-230],[-608,-115],[-590,-2],[-641,100],[-582,217],[-518,252],[-477,320],[-360,320]];
export const roads:Road[]=[...cityX.map(x=>({points:[[x,-320],[x,320]] as P[],width:x===0?24:15,lanes:x===0?4:2})),...cityZ.map(z=>({points:[[-360,z],[z===0?233: z===-160?241:z===160?230:220,z]] as P[],width:z===0?22:15,lanes:2})),{points:coast,width:17,lanes:2},{points:mountain,width:13,lanes:2},{points:[[0,320],[0,660]],width:24,lanes:4},{points:[[0,-320],[0,-660]],width:24,lanes:4}];
const lots=[[-68,91,47,43],[-192,-92,42,49],[70,212,52,35]];
const ramps=[[-53,89,5.5,6,1.45],[74,223,6,7,1.2]];
export const spawn = {x:4,z:112,yaw:0};
export const startFor = (race?:string) => race==='sprint'?{x:225,z:265,yaw:-.12}:race==='circuit'?{x:-116,z:112,yaw:0}:race==='time'?{x:4,z:-180,yaw:0}:race==='speed'?{x:4,z:305,yaw:0}:race==='drift'?{x:-60,z:112,yaw:0}:spawn;
export const checkpoints:Record<string,P[]>={sprint:[[231,176],[242,43],[240,-145],[222,-307]],circuit:[[-120,0],[-120,-160],[-240,-160],[-240,0],[-120,0],[-120,-160],[-240,-160],[-240,0],[-120,0]],time:[[4,-310],[4,-411],[4,-530],[4,-636]]};
export const blocks:{x:number;z:number;w:number;d:number}[]=[];
const within = (a:number,b:number,r:number)=>Math.abs(a-b)<r;
export function surface(x:number,z:number){
  if(lots.some(([a,b,w,d])=>within(x,a,w/2)&&within(z,b,d/2))) return true;
  for(const road of roads) for(let j=1;j<road.points.length;j++){
    const [ax,az]=road.points[j-1], [bx,bz]=road.points[j]; const dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    if((x-ax-t*dx)**2+(z-az-t*dz)**2 < (road.width*.55)**2) return true;
  }
  return false;
}
export function rampAt(x:number,z:number){for(const [a,b,w,d,h] of ramps) if(within(x,a,w/2)&&within(z,b,d/2)) return (1-(z-b+d/2)/d)*h;return 0;}
export function collision(x:number,z:number){
  return x>263 || x< -704 || Math.abs(z)>681 || blocks.some(b=>within(x,b.x,b.w/2+.8)&&within(z,b.z,b.d/2+1.35));
}

export function makeWorld(scene:T.Scene, rain:boolean, night:boolean, low:boolean){
  blocks.length=0;
  let seed=618188;
  const rng=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  const mat=(color:number,roughness=.82,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const grass=mat(night?0x1a2923:0x4d6351), sand=mat(0x968b76), water=mat(night?0x123253:0x1c6e83,.22,.26), tar=mat(rain?0x1d2029:0x30353c,rain?.28:.92,rain?.34:0), walk=mat(0x757b81), white=mat(0xd6dede), yellow=mat(0xf2be59), rails=mat(0x95a8ae,.49,.38), dark=mat(0x25323d);
  const asphalt=document.createElement('canvas');asphalt.width=128;asphalt.height=128;const brush=asphalt.getContext('2d')!;const grain=brush.createImageData(128,128);
  for(let i=0;i<grain.data.length;i+=4){const v=175+rng()*80;grain.data[i]=v;grain.data[i+1]=v;grain.data[i+2]=v;grain.data[i+3]=255;}brush.putImageData(grain,0,0);
  const pavement=new T.CanvasTexture(asphalt);pavement.colorSpace=T.SRGBColorSpace;pavement.wrapS=pavement.wrapT=T.RepeatWrapping;pavement.repeat.set(2,54);pavement.anisotropy=4;tar.map=pavement;
  const geo=new T.BoxGeometry(1,1,1), batches=new Map<T.Material,{x:number;y:number;z:number;w:number;h:number;d:number;yaw:number}[]>();
  function box(m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number,yaw=0){
    let bucket=batches.get(m);if(!bucket){bucket=[];batches.set(m,bucket);}bucket.push({x,y,z,w,h,d,yaw});
  }
  function obstacle(m:T.Material,w:number,h:number,d:number,x:number,z:number){box(m,w,h,d,x,h/2,z);blocks.push({x,z,w,d});}
  box(grass,1200,.5,1710,-327,-.31,0);
  box(sand,23,.42,1700,252,-.23,0);
  box(water,850,.45,2500,688,-.31,0);
  function stripe(m:T.Material,a:P,b:P,y:number,w:number){const dx=b[0]-a[0],dz=b[1]-a[1];box(m,w,.022,Math.hypot(dx,dz)+.03,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.atan2(dx,dz));}
  const intersections:P[]=cityZ.flatMap(z=>[...cityX, z===0?233:z===-160?241:z===160?230:220].map(x=>[x,z] as P));
  for(const r of roads){
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1], b=r.points[i], dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length;
      const at=(v:number,offset=0):P=>[a[0]+dx*v+nx*offset,a[1]+dz*v+nz*offset];
      stripe(walk,a,b,-.007,r.width+1.8);stripe(tar,a,b,.014,r.width);
      for(const side of [-1,1]) stripe(white,at(0,side*(r.width/2-.45)),at(1,side*(r.width/2-.45)),.032,.123);
      for(let t=4;t<length-3;t+=11){
        const [x,z]=at(t/length); if(intersections.some(p=>within(x,p[0],14)&&within(z,p[1],14)))continue;
        for(const off of r.lanes===4?[-6,0,6]:[0]) stripe(off===0?yellow:white,at(t/length,off),at((t+4.2)/length,off),.036,off===0?.16:.12);
      }
    }
  }
  for(const [x,z,w,d] of lots){
    box(tar,w,.035,d,x,.019,z);
    for(let j=-w/2+4;j<w/2-2;j+=3.7){box(white,.12,.025,5,x+j,.045,z-d/2+4);box(white,.12,.025,5,x+j,.045,z+d/2-4);}
  }
  for(const [x,z,w,d,h] of ramps){
    const gm=new T.BufferGeometry();gm.setAttribute('position',new T.Float32BufferAttribute([-w/2,0,d/2,w/2,0,d/2,-w/2,h,-d/2,w/2,h,-d/2],3));gm.setIndex([0,1,2,1,3,2]);gm.computeVertexNormals(); const m=new T.Mesh(gm,rails);m.position.set(x,.05,z);m.receiveShadow=true;scene.add(m);
  }
  // Window grids are painted onto local textures, so an entire tower is one mesh.
  const facadeMats=[0x7897a9,0xaaa39b,0x57798d,0xb5b9b5,0x8ea1ae,0x6a798b].map(color=>{
    const cv=document.createElement('canvas');cv.width=128;cv.height=256;const ctx=cv.getContext('2d')!;
    ctx.fillStyle='#'+color.toString(16);ctx.fillRect(0,0,128,256);
    for(let y=5;y<256;y+=16) for(let x=5;x<128;x+=16){ctx.fillStyle=night&&rng()>.74?'#d3a962':rng()>.38?'#3f647a':'#294657';ctx.fillRect(x,y,10,10);ctx.fillStyle='#94a7ac';ctx.fillRect(x,y,10,1);}
    const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace; tex.anisotropy=4;
    return new T.MeshStandardMaterial({map:tex,roughness:.68,emissive:night?0x1b2830:0x000000,emissiveIntensity:.45});
  });
  for(let ix=0;ix<3;ix++) for(let iz=0;iz<4;iz++){
    const bx=-300+120*ix,bz=-240+160*iz;
    box(walk,103,.20,140,bx,.07,bz);
    for(const xx of [-29,29]) for(const zz of [-38,38]){
      const x=bx+xx+(rng()-.5)*9,z=bz+zz+(rng()-.5)*12;
      if(lots.some(([a,b,w,d])=>within(x,a,w/2+23)&&within(z,b,d/2+23)))continue;
      const w=23+rng()*16,d=23+rng()*17,h=(10+rng()*48)*(ix===2?1.15:.83);
      obstacle(facadeMats[Math.floor(rng()*facadeMats.length)],w,h,d,x,z);box(dark,w+.8,.6,d+.8,x,h,z);box(walk,w*.52,2.5,d*.52,x,h+1.4,z);
      if(rng()>.64)box(rails,.32,7,.32,x,h+5,z);
    }
  }
  const trunk=mat(0x504a3e), leaves=mat(0x3b644a), leaves2=mat(0x507d57), mountainMats=[mat(0x637063),mat(0x657777),mat(0x7e8273)];
  const foliage=new T.IcosahedronGeometry(1,1), cliff=new T.IcosahedronGeometry(1,2), treePositions:T.Vector3[][]=[[],[]];
  const peaks=cliff.attributes.position;
  for(let i=0;i<peaks.count;i++){const x=peaks.getX(i),y=peaks.getY(i),z=peaks.getZ(i);const f=1+.19*Math.sin(x*9.5+y*8+z*4)*Math.cos(z*7-x*5);peaks.setXYZ(i,x*f+Math.max(0,y)*.22,y*(1+.18*Math.sin(x*6-z*5)),z*f);}
  cliff.computeVertexNormals();
  function tree(x:number,z:number,palm:boolean){
    const h=3.2+rng()*2.5;box(trunk,.25,h,.25,x,h/2,z);
    if(palm){for(let i=0;i<5;i++){const a=i*6.283/5;box(leaves,.40,.25,2.8,x+Math.sin(a)*.8,h,z+Math.cos(a)*.8,a);}}
    else treePositions[rng()>.5?0:1].push(new T.Vector3(x,h,z));
  }
  for(let i=0;i<(low?36:74);i++){const z=-320+i*640/(low?35:73);const x=253+(rng()-.5)*6;if(!surface(x,z))tree(x,z,true);}
  for(let i=0;i<(low?45:100);i++){const x=-685+rng()*850,z=-415+rng()*850;if((x<-370||x>10)&&!surface(x,z)&&!collision(x,z))tree(x,z,false);}
  const path=mat(0x8a8171);
  stripe(path,[24,141],[165,141],.014,2.7);stripe(path,[42,132],[148,49],.014,2.8);stripe(path,[148,49],[189,75],.014,2.8);
  for(let i=0;i<(low?12:22);i++){const x=29+rng()*134,z=27+rng()*112;if(!surface(x,z))tree(x,z,false);}
  for(let i=0;i<5;i++){const x=31+i*27;box(trunk,1.9,.14,.42,x,.65,138);box(rails,.12,.61,.34,x-.61,.30,138);box(rails,.12,.61,.34,x+.61,.30,138);}
  for(let i=0;i<30;i++){
    const x=i<19?-717-rng()*124:-600+rng()*760,z=i<19?-680+rng()*1320:(i%2===0?1:-1)*(690+rng()*180),h=48+rng()*125;
    const m=new T.Mesh(cliff,mountainMats[i%3]);m.position.set(x,-h*.35,z);m.scale.set(52+rng()*82,h*.87,53+rng()*77);m.rotation.y=rng()*6.28;scene.add(m);
  }
  const wall=mat(0x70747a), glow=new T.MeshStandardMaterial({color:0xd5f1ff,emissive:0xc4e4ff,emissiveIntensity:night?2:1});
  obstacle(wall,2,6,116,-13,-477);obstacle(wall,2,6,116,13,-477);box(wall,28,1.4,116,0,6.2,-477);
  for(let i=0;i<11;i++)box(glow,16,.055,.19,0,5.47,-424-i*10);
  const station=mat(0x17a79e);
  obstacle(walk,23,4,10,74,194);box(station,27,.6,17,74,4,215);
  for(const x of [65,83]){box(dark,.45,4,.45,x,2,215);obstacle(station,1,1.5,1.5,x,216);}
  const sign=document.createElement('canvas');sign.width=256;sign.height=64;const ctx=sign.getContext('2d')!;ctx.fillStyle='#10847e';ctx.fillRect(0,0,256,64);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 30px sans-serif';ctx.fillText('APEX FUEL',128,43);const label=new T.CanvasTexture(sign);label.colorSpace=T.SRGBColorSpace;
  const placard=new T.Mesh(new T.PlaneGeometry(9,2.25),new T.MeshBasicMaterial({map:label,side:T.DoubleSide}));placard.position.set(74,5.3,222);scene.add(placard);
  const signals:T.MeshStandardMaterial[][]=[];
  intersections.filter(([x,z])=>x<100&&Math.abs(z)<300).forEach(([x,z],i)=>{
    const u=x+(x===0?12.9:8.3),v=z+9.6;
    box(rails,.17,4.8,.17,u,2.4,v);box(dark,.46,1.17,.45,u,4.51,v);
    const signal=[0xff3027,0xffbd29,0x21f68a].map((c,k)=>{if(i===0)signals.push([]);const m=new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:k===0?2:.05});signals[k].push(m);return m;});
    signal.forEach((s,k)=>{box(s,.21,.19,.48,u,4.88-k*.34,v);});
    for(let a=-6;a<=6;a+=1.1) if(Math.abs(a)>.3)box(white,.39,.026,2.6,x+a,.048,z+9.4);
  });
  for(let z=-644;z<=660;z+=44){if(z< -413&&z> -535)continue;for(const s of [-1,1]){box(dark,.24,8,.24,s*13,4,z);box(dark,3,.17,.2,s*11.65,7.96,z);box(glow,.6,.095,.39,s*10.45,7.90,z);}}
  for(let i=1;i<coast.length-1;i++){
    const a=coast[i],b=coast[i+1];if(i===coast.length-2)break;
    stripe(rails,[a[0]+10,a[1]],[b[0]+10,b[1]],.72,.13);
    for(let j=1;j<10;j++)box(rails,.12,.69,.12,a[0]+10+(b[0]-a[0])*j/10,.36,a[1]+(b[1]-a[1])*j/10);
  }
  const transform=new T.Object3D();
  for(const [i,trees] of treePositions.entries()){const mesh=new T.InstancedMesh(foliage,i===0?leaves:leaves2,trees.length);trees.forEach((pos,j)=>{transform.position.copy(pos);transform.scale.set(1.5,2.1,1.5);transform.updateMatrix();mesh.setMatrixAt(j,transform.matrix);});scene.add(mesh);}
  for(const [m,items] of batches){const mesh=new T.InstancedMesh(geo,m,items.length);items.forEach((v,i)=>{transform.position.set(v.x,v.y,v.z);transform.scale.set(v.w,v.h,v.d);transform.rotation.y=v.yaw;transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);});mesh.receiveShadow=true;mesh.castShadow=facadeMats.some(f=>f===m);scene.add(mesh);}
  return {signals};
}
