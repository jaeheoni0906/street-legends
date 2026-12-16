import * as T from 'three';

// Styling knobs for the ten original bodies: nose, shoulders, side tuck, roof sweep,
// fender crown, waist pinch, nose rake, and front axle ratio.
export const styling = [
  [.75,.99,.11,.77,.156,.089,.115,.61], [.83,1.02,.125,1.03,.056,.147,.228,.65],
  [.78,1.04,.13,.98,.112,.132,.194,.63], [.74,1.03,.151,1.07,.136,.16,.236,.64],
  [.89,.985,.052,.68,.077,.063,.071,.61], [.81,1.02,.108,.96,.087,.134,.20,.63],
  [.84,.979,.060,.62,.080,.069,.105,.62], [.79,1.01,.080,.91,.106,.104,.155,.63],
  [.90,1.01,.081,.81,.081,.105,.129,.63], [.84,1.05,.097,.84,.111,.117,.15,.62],
] as const;
export type Styling=typeof styling[number];
export type Section=[z:number,width:number,center:number,shoulder:number,floor:number];
export type Point2=readonly [number,number];

const {lerp,clamp,smoothstep}=T.MathUtils;
export function curve(y0:number,y1:number,y2:number,y3:number,t:number){
  return .5*((2*y1)+(-y0+y2)*t+(2*y0-5*y1+4*y2-y3)*t*t+(-y0+3*y1-3*y2+y3)*t*t*t);
}
export function sample(rows:Section[],z:number,j:number){
  let i=0;while(i<rows.length-2&&rows[i+1][0]<z)i++;
  const a=rows[i],b=rows[i+1],t=clamp((z-a[0])/(b[0]-a[0]),0,1);
  return curve(rows[Math.max(0,i-1)][j],a[j],b[j],rows[Math.min(rows.length-1,i+2)][j],t);
}
export function skin(rows:Section[],f:(x:number,z:number)=>T.Vector3, mat:T.Material, splits=32){
  const verts:number[]=[],uv:number[]=[],inds:number[]=[];
  const start=rows[0][0],end=rows[rows.length-1][0],strips=rows.length*4;
  for(let k=0;k<=strips;k++)for(let j=0;j<=splits;j++){
    const p=f(j/splits*2-1,lerp(start,end,k/strips));verts.push(p.x,p.y,p.z);uv.push(j/splits,k/strips);
    const idx=k*(splits+1)+j;if(k<strips&&j<splits)inds.push(idx,idx+splits+1,idx+1,idx+1,idx+splits+1,idx+splits+2);
  }
  return new T.Mesh(geometry(verts,uv,inds),mat);
}
export function geometry(verts:number[],uv:number[],inds:number[]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(inds);g.computeVertexNormals();return g;
}

export function bodySurface(w:number,l:number,hood:number,front:number,rear:number,tireRadius:number,style:number){
  const [nose,broad,tuck,,crown,pinch,rake]=styling[style];
  const shoulder=Math.max(hood+.01,tireRadius*2+.005);
  const fender=shoulder+crown;
  const rows:Section[]=[
    [-l,w*nose,hood*.84,hood*.76,.225],[-l*.94,w*(nose*.44+.53),hood*.91,Math.max(hood*.82,shoulder*.83),.183],
    [-l*.82,w*.965,hood*.98,shoulder+.027,.178],[front,w*.99,hood*1.02,fender,.176],
    [front+l*.17,w*.976,hood*1.075,shoulder+.029,.182],[-l*.27,w*(1-pinch),hood*1.13,hood*.962,.172],
    [-l*.02,w*(1-pinch),hood*1.125,hood*.978,.17],[l*.28,w*(1-pinch*.57),hood*1.143,shoulder+.018,.172],
    [rear,w*broad,hood*1.15,fender+(style===1?.018:.044),.182],[l*.815,w*(broad*.77+.218),hood*1.137,shoulder+.015,.194],
    [l*.947,w*(broad*.50+.430),hood*1.065,hood*.993,.204],[l,w*(broad*.51+.345),hood*.944,hood*.86,.245],
  ];
  const lift=Math.max(0,.625-hood);
  for(const row of rows){
    const a=row[0]/l;
    row[2]+=lift*(.23+.74*smoothstep(1-Math.abs(a),0,.32));
    row[3]+=.22*lift*smoothstep(1-Math.abs(a),0,.38);
  }
  const archHeight=(z:number,y:number)=>{
    const frontDx=(z-front)/(tireRadius+.103), rearDx=(z-rear)/(tireRadius+.108);
    return Math.max(y,...[frontDx,rearDx].map(dx=>Math.abs(dx)<1?tireRadius+.022+(tireRadius+.035)*Math.sqrt(1-dx*dx):0));
  };
  function point(u:number,z:number,offset=0){
    const a=Math.min(1,Math.abs(u)),s=Math.sign(u), wide=sample(rows,z,1),mid=sample(rows,z,2),edge=sample(rows,z,3),low=sample(rows,z,4);
    const n=smoothstep(a,.23,.82), profile=lerp(mid,edge,n)-.013*Math.sin(a*Math.PI);
    const side=smoothstep(a,.815,1);
    const x=wide*a*(1-tuck*side)+.028*Math.sin(side*Math.PI);
    const y=lerp(profile,archHeight(z,low),side);
    const cap=(z<0?-1:1)*(z<0?rake:.10)*a*a*smoothstep(Math.abs(z)/l,.69,1);
    return new T.Vector3(s*(x+offset*side),y+offset*(1-side),z-cap);
  }
  return {rows,point,archHeight};
}

// Triangulated appliqué sampled directly from the body, so lights and seams sit flush.
export function panel(outline:readonly Point2[], project:(x:number,y:number)=>T.Vector3, material:T.Material,n=4){
  const v:number[]=[],uv:number[]=[],indices:number[]=[];
  const shape=outline.map(([x,y])=>new T.Vector2(x,y));
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(shape,[])){
    const pa=shape[a],pb=shape[b],pc=shape[c], start=v.length/3;
    for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
      const s=j/n,t=k/n,x=pa.x+(pb.x-pa.x)*s+(pc.x-pa.x)*t,y=pa.y+(pb.y-pa.y)*s+(pc.y-pa.y)*t;
      const p=project(x,y);v.push(p.x,p.y,p.z);uv.push(s,t);
      if(j+k<n){const idx=start+j*(n+1)-j*(j-1)/2+k;indices.push(idx,idx+n+1-j,idx+1);if(j+k<n-1)indices.push(idx+1,idx+n+1-j,idx+n+2-j);}
    }
  }
  return new T.Mesh(geometry(v,uv,indices),material);
}

export function trim(points:T.Vector3[],radius:number,material:T.Material){
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points,false,'centripetal'),Math.max(7,points.length*2),radius,5,false),material);
}
