import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bodySurface, geometry, panel, sample, skin, styling, trim, type Point2, type Section } from './bodywork';
import type { Car } from './catalog';

function batch(parent:T.Group){
  const groups=new Map<T.Material,T.Mesh[]>();
  for(const o of parent.children)if(o instanceof T.Mesh&&!Array.isArray(o.material)&&!o.material.transparent){const list=groups.get(o.material);if(list)list.push(o);else groups.set(o.material,[o]);}
  for(const [mat,list] of groups)if(list.length>1){
    const indexed=list.every(p=>p.geometry.index!==null);
    const gs=list.map(p=>{p.updateMatrix();return (!indexed&&p.geometry.index?p.geometry.toNonIndexed():p.geometry.clone()).applyMatrix4(p.matrix);});
    const joint=mergeGeometries(gs);gs.forEach(g=>g.dispose());if(!joint)continue;
    list.forEach(m=>{parent.remove(m);m.geometry.dispose();});parent.add(new T.Mesh(joint,mat));
  }
}

const polyLamp:readonly Point2[][]=[
  [[.03,.49],[.18,.14],[.57,.04],[.88,.24],[.95,.59],[.77,.90],[.39,.98],[.13,.79]],
  [[.01,.29],[.99,.02],[.86,.48],[.54,.93],[.18,.76]],
  [[.02,.15],[.99,.04],[.81,.49],[.49,.98],[.16,.68]],
  [[.02,.52],[.14,.14],[.91,.07],[.98,.48],[.71,.97],[.27,.90]],
  [[.03,.09],[.97,.19],[.91,.70],[.55,.95],[.06,.55]],
  [[.02,.29],[.97,.03],[.86,.66],[.37,.97],[.17,.64]],
  [[.02,.22],[.92,.08],[.97,.55],[.64,.88],[.05,.67]],
  [[.07,.53],[.24,.12],[.97,.13],[.93,.63],[.42,.87]],
  [[.02,.21],[.97,.12],[.89,.70],[.52,.89],[.04,.58]],
  [[.03,.23],[.97,.14],[.93,.78],[.03,.75]],
];
const metalTone=[0xb2a08a,0x22252b,0x969a9e,0x474b51,0x4e545d,0x65696d,0x55545c,0x777e86,0x9ea7ab,0x555a67];
const sport=0xc43a29;
const rect=(x:number,y:number,w:number,h:number):Point2[]=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];

export function vehicle(car:Car, color:string){
  const [w,l,h,hood,c,wing,style,cl]=car.shape;
  const group=new T.Group(), chassis=new T.Group();group.add(chassis);
  const metal=(color:number,metalness=.22,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
  const paint=new T.MeshPhysicalMaterial({color,metalness:.45,roughness:.235,clearcoat:1,clearcoatRoughness:.085,side:T.DoubleSide});
  const black=metal(0x0c1014,.26,.39), carbon=metal(0x20242a,.44,.35), seam=metal(0x222a32,.08,.60), tire=metal(0x101214,0,.87), rubber=metal(0x1c1e22,0,.91), rim=metal(metalTone[style],.77,.27), rotor=metal(0x73777d,.7,.48), finish=metal(0xaab7bd,.85,.25), interior=metal(0x202731,.03,.76), caliper=metal(style===0?0xdcb33b:sport,.26,.37), redLens=metal(0x580d16,.3,.28);
  const glass=new T.MeshPhysicalMaterial({color:0x1b2a34,metalness:.25,roughness:.13,transparent:true,opacity:.71,depthWrite:false,side:T.DoubleSide,clearcoat:1,clearcoatRoughness:.11});
  const head=new T.MeshStandardMaterial({color:0xe5f6ff,emissive:0xbadfff,emissiveIntensity:1,side:T.DoubleSide});
  const tail=new T.MeshStandardMaterial({color:0xf82e40,emissive:0xf91229,emissiveIntensity:.8,side:T.DoubleSide});
  const box=(p:T.Group,m:T.Material,sx:number,sy:number,sz:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.BoxGeometry(sx,sy,sz),m);o.position.set(x,y,z);p.add(o);return o;};
  const oval=(p:T.Group,m:T.Material,sx:number,sy:number,sz:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.SphereGeometry(1,16,10),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o;};
  const front=-l*styling[style][7], rear=l*(style===7?.66:.64);
  const radius=style===1||style===9?.365:style===6?.353:.348;
  const body=bodySurface(w,l,hood,front,rear,radius,style);
  chassis.add(skin(body.rows,body.point,paint,52));
  for(const sign of [-1,1]){
    const end=sign*l, pos:number[]=[], uv:number[]=[], ix:number[]=[];
    for(let j=0;j<=52;j++){
      const u=j/26-1, p=body.point(u,end);
      pos.push(p.x,p.y,p.z,p.x*.956,.183+.037*u*u,p.z-sign*.024);uv.push(j/52,1,j/52,0);
      if(j<52)ix.push(j*2,j*2+1,j*2+2,j*2+1,j*2+3,j*2+2);
    }
    chassis.add(new T.Mesh(geometry(pos,uv,ix),paint));
  }
  function fascia(x:number,y:number,side:number,depth=.014){
    const [nose,broad,,,,,rake]=styling[style];const flank=x/(w*(side<0?nose:broad*.51+.345));
    return new T.Vector3(x,y,side*(l-(side<0?rake:.10)*flank*flank+depth));
  }
  const frontPart=(shape:Point2[],m:T.Material,d=.016)=>chassis.add(panel(shape,(x,y)=>fascia(x,y,-1,d),m));
  const rearPart=(shape:Point2[],m:T.Material,d=.016)=>chassis.add(panel(shape,(x,y)=>fascia(x,y,1,d),m));
  const lip=hood*.31, opening=hood*.62;
  const intakeCenter=style===6?.26:style===9?.235:style===4?.54:style===1?.47:.43;
  const center:Point2[]=[[-w*intakeCenter,lip],[-w*intakeCenter*.93,opening],[w*intakeCenter*.93,opening],[w*intakeCenter,lip],[w*intakeCenter*.72,lip-.028],[-w*intakeCenter*.72,lip-.028]];
  if(style===6){for(const s of [-1,1])frontPart([[s*.018,lip],[s*.017,opening+.055],[s*.206,opening+.035],[s*.242,opening-.01],[s*.211,lip]],black);}
  else if(style===9){const arch=Array.from({length:18},(_,i):Point2=>[Math.cos(i/18*Math.PI*2)*.19,hood*.53+Math.sin(i/18*Math.PI*2)*.155]);frontPart(arch,black);chassis.add(trim([...arch,arch[0]].map(([x,y])=>fascia(x,y,-1,.031)),.012,finish));}
  else frontPart(center,black);
  for(let i=0;i<3;i++)if(style!==9){const y=lip+(opening-lip)*(.23+i*.232);const range=style===6?.192:w*intakeCenter*.78;for(const s of [-1,1])chassis.add(trim([fascia(s*.015,y,-1,.023),fascia(s*range*.5,y,-1,.023),fascia(s*range,y,-1,.019)],.006,carbon));}
  const lowLine=Array.from({length:13},(_,i)=>{const u=(i/6-1)*.91;const p=body.point(u,-l);return new T.Vector3(p.x,.196+u*u*.016,p.z-.054);});
  chassis.add(trim(lowLine,.025,carbon));
  for(const s of [-1,1]){
    const mirror=oval(chassis,paint,.131,.063,.155,s*w*.988,hood+.197,c-.51);mirror.rotation.y=s*.28;
    const mirrorFace=oval(chassis,finish,.104,.046,.022,s*w*1.013,hood+.20,c-.372);mirrorFace.rotation.y=s*.28;
    chassis.add(trim([new T.Vector3(s*w*.81,hood+.10,c-.47),new T.Vector3(s*w*.91,hood+.148,c-.487),new T.Vector3(s*w*.993,hood+.18,c-.498)],.025,black));
    const seat=oval(chassis,interior,.205,.268,.081,s*.335,hood+.173,c+.24);seat.rotation.x=-.165;
    oval(chassis,interior,.099,.12,.070,s*.335,hood+.399,c+.27);
    oval(chassis,interior,.197,.063,.251,s*.335,hood+.018,c+.04);
    const ventX=w*(style===1?.54:.57), ventY=hood*(style===1?.74:.65);
    frontPart([[s*ventX*.76,lip+.015],[s*ventX*.85,ventY],[s*ventX*1.28,ventY-.023],[s*ventX*1.25,lip],[s*ventX*.96,lip-.022]],black);
    if(style===1||style===5||style===3)chassis.add(trim([fascia(s*ventX*.81,lip+.01,-1,.03),fascia(s*ventX*.93,ventY-.011,-1,.028),fascia(s*ventX*1.17,ventY-.018,-1,.033)],.015,carbon));
    // Lighting appliqués follow the fender instead of floating above the body.
    const projection=(x:number,y:number,d=.014)=>body.point(s*T.MathUtils.lerp(style===0?.51:.48,style===0?.81:.848,x),T.MathUtils.lerp(-l*(style===0?.923:.951),-l*(style===0?.684:.744),y),d);
    chassis.add(panel(polyLamp[style],projection,black,8));
    if(style===0){
      const ovalOutline=Array.from({length:20},(_,i):Point2=>[.495+Math.cos(i/20*Math.PI*2)*.335,.51+Math.sin(i/20*Math.PI*2)*.339]);
      chassis.add(trim([...ovalOutline,ovalOutline[0]].map(([x,y])=>projection(x,y,.016)),.012,head));
      for(const x of [.39,.57])for(const y of [.40,.62])chassis.add(panel(rect(x,y,.09,.109),(a,b)=>projection(a,b,.017),head));
    }else if(style===9){
      for(let i=0;i<4;i++)chassis.add(panel(rect(.17+i*.205,.418,.104,.275),(x,y)=>projection(x,y,.017),head));
    }else{
      const drl:Point2[]=style===1?[[.15,.35],[.55,.41],[.82,.25],[.68,.60],[.52,.43],[.38,.67]]:style===5?[[.15,.44],[.72,.37],[.82,.19]]:[[.13,.34],[.42,.40],[.69,.46],[.82,.36]];
      const seg=(a:Point2,b:Point2)=>chassis.add(trim(Array.from({length:9},(_,i)=>projection(T.MathUtils.lerp(a[0],b[0],i/8),T.MathUtils.lerp(a[1],b[1],i/8),.023)),style===1?.013:.012,head));
      for(let i=1;i<drl.length;i++)if(style!==1||i!==3)seg(drl[i-1],drl[i]);
      if(style!==1)chassis.add(panel(rect(.55,.50,.115,.14),(x,y)=>projection(x,y,.016),head));
    }
    // Creases, recessed intake and wheel-lip seam.
    const side=(u:number,z:number,d=.008)=>body.point(s*u,z,d);
    const line=(list:Point2[],m:T.Material,r:number)=>{
      const path=new T.SplineCurve(list.map(([u,z])=>new T.Vector2(u,z)));
      chassis.add(trim(path.getPoints(Math.max(6,list.length*5)).map(p=>side(p.x,p.y,.006)),r,m));
    };
    line([[.95,front+.47],[.9,-l*.29],[.91,c+.18],[.94,rear-.49]],seam,.007);
    line([[.63,c-cl*.80],[.87,-l*.23],[.98,-l*.18],[.985,l*.25],[.94,l*.33]],seam,.006);
    line([[.91,c+.38],[.92,c+.53]],black,.015);
    line([[.994,front+.56],[.999,-l*.20],[.999,l*.20],[.995,rear-.56]],carbon,.021);
    if([1,2,3,5,8,9].includes(style)){
      const sideVent:Point2[]=[[.929,l*.13],[.925,l*.36],[.981,l*.432],[.988,l*.292],[.979,l*.19]];
      chassis.add(panel(sideVent,(u,z)=>side(u,z,.012),black,7));
      line([[.923,l*.146],[.907,l*.347],[.914,l*.396]],paint,.016);
    }
    if(style===0||style===6||style===7){
      const vent:Point2[]=[[.33,-l*.71],[.49,-l*.71],[.41,-l*.49],[.35,-l*.48]];
      chassis.add(panel(vent,(u,z)=>side(u,z,.007),black));
    }
    const backY=hood*.79, tailX=w*(style===9?.405:.563);
    if(style===2||style===4){
      for(let i=0;i<(style===4?2:1);i++){
        const x=s*(tailX+i*.158), circle=(r:number)=>Array.from({length:20},(_,j):Point2=>[x+r*Math.cos(j/20*6.2832),backY+r*.71*Math.sin(j/20*6.2832)]);
        rearPart(circle(.10),redLens);const ring=circle(.073);chassis.add(trim([...ring,ring[0]].map(([a,b])=>fascia(a,b,1,.028)),.012,tail));
      }
    }else{
      rearPart([[s*(tailX-.20),backY-.034],[s*(tailX-.20),backY+.014],[s*(tailX+.18),backY+.04],[s*(tailX+.17),backY-.032]],redLens);
      const trace:Point2[]=[[s*(tailX-.17),backY-.007],[s*(tailX+.05),backY],[s*(tailX+.152),backY+.019]];
      chassis.add(trim(trace.map(([x,y])=>fascia(x,y,1,.028)),.015,tail));
      if(style===1)chassis.add(trim([[s*tailX,backY-.017],[s*(tailX+.075),backY+.007],[s*(tailX+.13),backY-.019]].map(([x,y])=>fascia(x,y,1,.030)),.010,tail));
    }
  }
  rearPart([[-w*.66,.211],[-w*.61,hood*.51],[w*.61,hood*.51],[w*.66,.211],[w*.48,.182],[-w*.48,.182]],black,.022);
  if(style===0||style===9)chassis.add(trim(Array.from({length:11},(_,i)=>fascia((i/5-1)*w*(style===0?.53:.64),hood*.79,1,.032)),.011,tail));
  for(const s of [-1,1]){
    const x=s*w*(style===0?.115:style===1?.13:style===3?.145:.53),y=hood*(style===3?.64:.40);
    const p=fascia(x,y,1,.06),sleeve=new T.Mesh(new T.TorusGeometry(style===1?.071:.052,.009,8,18),finish);sleeve.position.copy(p);sleeve.scale.set(style===1?1.35:1,style===1?.64:.91,1);chassis.add(sleeve);
    oval(chassis,black,.050,.041,.017,p.x,p.y,p.z-.004);
  }
  for(let i=-2;i<=2;i++)box(chassis,carbon,.023,.074,.20,i*.154,.217,l-.045);

  const sweep=styling[style][3];
  const ca=c-cl*.98, cb=c+cl*(style===0?1.21:1.03);
  const baseA=body.point(0,ca).y-.022,baseB=body.point(0,cb).y-.026;
  const roof:Section[]=[
    [ca,w*.725,baseA,baseA,baseA-.021],[c-cl*.72,w*.72,T.MathUtils.lerp(baseA,h,.37),T.MathUtils.lerp(baseA,h,.25),baseA],
    [c-cl*.35*sweep,w*.66,h-.052,h-.13,baseA+.015],[c-cl*.11,w*.643,h,h-.087,baseA+.025],
    [c+cl*.25,w*.656,h-.015,h-.103,baseB+.009],[c+cl*.46,w*.68,h-.082,h-.188,baseB],
    [c+cl*.71,w*.713,T.MathUtils.lerp(baseB,h,.47),T.MathUtils.lerp(baseB,h,.24),baseB], [cb,w*.722,baseB,baseB,baseB-.028],
  ];
  function canopy(u:number,z:number,offset=0){
    const a=Math.abs(u);const width=sample(roof,z,1), upper=sample(roof,z,2), shoulder=sample(roof,z,3),floor=sample(roof,z,4);
    const taper=T.MathUtils.smoothstep(a,.63,1);
    return new T.Vector3(u*width+Math.sign(u)*offset*taper,T.MathUtils.lerp(T.MathUtils.lerp(upper,shoulder,(a/.76)**2*.82),floor,taper)+offset*(1-taper),z);
  }
  chassis.add(skin(roof,canopy,glass,30));
  const roofFront=c-cl*.355*sweep,roofBack=c+cl*.465;
  const roofPanel:Point2[]=[[-.59,roofFront+.10],[-.51,roofFront],[.51,roofFront],[.59,roofFront+.10],[.64,roofBack-.085],[.54,roofBack],[-.54,roofBack],[-.64,roofBack-.085]];
  chassis.add(panel(roofPanel,(x,z)=>canopy(x,z,.020),style===1||style===6?carbon:paint,7));
  for(const s of [-1,1]){
    const band=(list:Point2[],m:T.Material,r:number)=>chassis.add(trim(list.map(([u,z])=>canopy(u*s,z,.012)),r,m));
    band([[.988,ca+.06],[.98,c-cl*.44],[.976,c+.25],[.98,cb-.10]],black,.016);
    band([[.97,ca+.10],[.81,c-cl*.70],[.66,roofFront+.008],[.635,c+.25],[.70,roofBack],[.971,cb-.075]],paint,.019);
    band([[.988,c+.33],[.88,c+.31],[.76,c+.28],[.647,c+.26]],black,.022);
  }
  box(chassis,interior,w*1.36,.096,.31,0,baseA+.014,c-cl*.63);
  const wheel=new T.Mesh(new T.TorusGeometry(.119,.022,8,24),carbon);wheel.position.set(-.33,baseA+.153,c-cl*.44);wheel.rotation.x=.23;chassis.add(wheel);
  if(wing){
    const y=wing===2?h+.04:hood+.26;
    const stand=wing===2?.60:.55;
    for(const s of [-1,1]){
      chassis.add(trim([new T.Vector3(s*w*stand,hood*1.08,l*.738),new T.Vector3(s*w*stand,y-.084,l*.79),new T.Vector3(s*w*stand,y,l*.77)],wing===2?.031:.022,carbon));
      if(wing===2)box(chassis,carbon,.024,.14,.31,s*w*.898,y-.016,l*.803).rotation.x=.13;
    }
    const wingRows:Section[]=[[l*.74,w*.87,y-.025,y-.025,y-.026],[l*.78,w*.895,y+.014,y+.011,y+.007],[l*.85,w*.89,y+.003,y+.002,y-.008],[l*.892,w*.87,y-.025,y-.026,y-.031]];
    chassis.add(skin(wingRows,(u,z)=>new T.Vector3(u*sample(wingRows,z,1),sample(wingRows,z,2)-.016*u*u,z),carbon,18));
  }

  const wheels:{hub:T.Group;axle:T.Group;front:boolean}[]=[];
  for(const s of [-1,1])for(const z of [front,rear]){
    const hub=new T.Group();hub.position.set(s*w*(z<0?.862:.879),radius,z);chassis.add(hub);
    const axle=new T.Group();hub.add(axle);const track=z<0?.245:.30, wheelR=radius*(style===0?.741:.768);
    const tireProfile=[[wheelR,-track/2],[radius*.89,-track*.49],[radius*.966,-track*.43],[radius,-track*.34],[radius,track*.32],[radius*.97,track*.43],[radius*.90,track*.50],[wheelR,track*.50],[wheelR,-track/2]];
    const tyre=new T.Mesh(new T.LatheGeometry(tireProfile.map(p=>new T.Vector2(...p)),44),tire);tyre.rotation.z=-Math.PI/2;axle.add(tyre);
    const outer=s*track/2;
    for(const [r,thick,x,m] of [[wheelR,.012,outer,rim],[radius*.916,.004,outer*.93,rubber],[radius*.876,.003,outer*.98,rubber],[wheelR*.93,.006,outer+s*.008,finish]] as const){const o=new T.Mesh(new T.TorusGeometry(r,thick,6,40),m);o.rotation.y=Math.PI/2;o.position.x=x;axle.add(o);}
    const drum=new T.Mesh(new T.CylinderGeometry(wheelR*.801,wheelR*.801,.025,38),rotor);drum.rotation.z=Math.PI/2;drum.position.x=outer*.72;axle.add(drum);
    oval(hub,caliper,.040,.083,.045,outer*.83,.035,-wheelR*.66);
    const face=s*(track/2+.006),n=[10,6,5,10,7,5,10,6,5,8][style];
    for(let k=0;k<n;k++){
      const a=k/n*6.283185+Math.PI/n;
      const point=(r:number,t:number,x:number)=>new T.Vector3(x,Math.cos(a+t)*wheelR*r,Math.sin(a+t)*wheelR*r);
      const profile:Point2[]=[[.175,-.30],[.28,-.16],[.66,-.049],[.97,-.085],[.98,.04],[.69,.049],[.32,.165],[.18,.30]];
      axle.add(panel(profile,(r,t)=>point(r,t,face-s*.027*Math.sin(r*Math.PI)),rim));
      if(style===1||style===2||style===5||style===8)axle.add(trim([point(.36,.035,face-s*.02),point(.64,.13,face-s*.020),point(.96,.14,face)],.010,rim));
      const b=(k/n+.035)*Math.PI*2;oval(axle,black,.008,.007,.007,outer*.83,Math.sin(b)*wheelR*.69,Math.cos(b)*wheelR*.69);
    }
    const center=new T.Mesh(new T.CylinderGeometry(.058,.062,.027,18),rim);center.rotation.z=Math.PI/2;center.position.x=face;axle.add(center);
    for(let i=0;i<5;i++)oval(axle,finish,.008,.008,.008,face+s*.014,Math.cos(i*6.283/5)*.041,Math.sin(i*6.283/5)*.041);
    batch(axle);wheels.push({hub,axle,front:z<0});
  }
  batch(chassis);
  group.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=o.material!==glass;o.receiveShadow=true;}});
  return {group,chassis,paint,head,tail,wheels,radius};
}

export function disposeScene(root:T.Object3D){
  const materials=new Set<T.Material>(),geometries=new Set<T.BufferGeometry>();
  root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Points){geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))materials.add(m);}});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>{if(m instanceof T.MeshStandardMaterial||m instanceof T.MeshBasicMaterial)m.map?.dispose();m.dispose();});
}
