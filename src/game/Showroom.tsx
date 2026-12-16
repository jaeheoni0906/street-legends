import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { disposeScene, vehicle } from './vehicle';
import { graphics } from './graphics';
import type { Car } from './catalog';

export default function Showroom({car,color,angle,low}:{car:Car;color:string;angle:number;low:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null), model=useRef<ReturnType<typeof vehicle>|null>(null), orbit=useRef(angle), drag=useRef({x:0,start:0,id:-1}), [error,setError]=useState(false);
  const room=useRef<{scene:T.Scene}|null>(null);
  useEffect(()=>{orbit.current=angle;},[angle]);
  useEffect(()=>{
    if(!canvas.current)return;
    const scene=new T.Scene();scene.background=new T.Color(0x101b25);scene.fog=new T.Fog(0x101b25,13,39);scene.environmentIntensity=1.22;
    const camera=new T.PerspectiveCamera(32,1,.1,80);camera.position.set(-5.9,2.14,-6.6);camera.lookAt(0,.59,0);
    let gl:ReturnType<typeof graphics>;try{gl=graphics(canvas.current,scene,camera,low,1.04);}catch{setError(true);return;}
    if(gl.software&&!low){gl.renderer.setPixelRatio(1);gl.renderer.setSize(canvas.current.clientWidth,canvas.current.clientHeight,false);}
    room.current={scene};
    const surface=new T.MeshStandardMaterial({color:0x0c1520,roughness:.52,metalness:.40}), concrete=new T.MeshStandardMaterial({color:0x14202b,roughness:.69}), glow=new T.MeshBasicMaterial({color:0x58e6de}), white=new T.MeshBasicMaterial({color:0xd9f6ff});
    function box(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;scene.add(o);return o;}
    box(38,.18,42,0,-.13,2,surface);box(38,8,.27,0,3.89,10,concrete);box(.28,8,40,10,3.89,0,concrete);box(.28,8,40,-12,3.89,0,concrete);
    for(let i=-4;i<=4;i++){box(.07,.018,32,i*2,-.033,0,concrete);box(34,.018,.07,0,-.033,i*2,concrete);box(.06,8,.18,i*2,3.89,9.78,surface);}
    for(let s of [-1,1]){box(15,.045,.10,0,1.42+s*.12,9.68,glow);box(15,.045,.10,0,4.44+s*.12,9.68,white);box(.05,.04,20,s*4.3,-.021,0,glow);}
    const stage=new T.Mesh(new T.CylinderGeometry(3.22,3.33,.060,72),surface);stage.position.y=-.043;stage.receiveShadow=true;scene.add(stage);
    const line=new T.Mesh(new T.TorusGeometry(3.25,.014,6,88),glow);line.rotation.x=Math.PI/2;line.position.y=-.019;scene.add(line);
    const cv=document.createElement('canvas');cv.width=cv.height=128;const ctx=cv.getContext('2d')!;
    const fade=ctx.createRadialGradient(64,64,8,64,64,64);fade.addColorStop(0,'#05090eee');fade.addColorStop(.54,'#05090ebc');fade.addColorStop(1,'#05090e00');ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
    const shadow=new T.Mesh(new T.PlaneGeometry(3.15,5.96),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,opacity:.88,polygonOffset:true,polygonOffsetFactor:-1}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.006;scene.add(shadow);
    const ambient=new T.HemisphereLight(0xe5f2ff,0x38414c,.97);scene.add(ambient);
    const light=new T.DirectionalLight(0xf4fbff,2.28);light.position.set(-5,7,-3);light.castShadow=!low;light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.024;scene.add(light);
    const rim=new T.DirectionalLight(0x75c7ed,1.43);rim.position.set(5,3,4);scene.add(rim);
    let frame=0, last:typeof model.current=null, lastColor=-1,lastWidth=-1,lastHeight=-1; const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const render=()=>{const m=model.current;const angle=orbit.current*Math.PI/180;
      const rotating=m&&Math.abs(m.group.rotation.y-angle)>.0003, width=gl.renderer.domElement.width,height=gl.renderer.domElement.height;
      const nextColor=m?.paint.color.getHex()??0;
      if(rotating&&m)m.group.rotation.y=T.MathUtils.lerp(m.group.rotation.y,angle,reduced?1:.12);
      if(rotating||m!==last||lastColor!==nextColor||lastWidth!==width||lastHeight!==height){
        camera.zoom=Math.min(1.23,Math.max(.77,camera.aspect*.87));camera.updateProjectionMatrix();
        shadow.rotation.z=m?.group.rotation.y??0;gl.renderer.render(scene,camera);last=m;lastColor=nextColor;lastWidth=width;lastHeight=height;
      }
      frame=requestAnimationFrame(render);
    };frame=requestAnimationFrame(render);
    return()=>{cancelAnimationFrame(frame);model.current=null;room.current=null;disposeScene(scene);light.shadow.dispose();gl.dispose();};
  },[low]);
  useEffect(()=>{const scene=room.current?.scene;if(!scene)return;const m=vehicle(car,car.paint);m.group.rotation.y=orbit.current*Math.PI/180;model.current=m;scene.add(m.group);return()=>{scene.remove(m.group);disposeScene(m.group);};},[car,low]);
  useEffect(()=>{model.current?.paint.color.set(color);},[color,car,low]);
  if(error)return <p className="sl-scene-msg">3D 화면을 열 수 없어요. 브라우저의 그래픽 가속을 켜고 다시 열어 주세요.</p>;
  return <canvas className="sl-canvas" ref={canvas} aria-label={`${car.name} 3D 미리보기. 아래 슬라이더로 돌릴 수 있어요.`} onPointerDown={e=>{drag.current={x:e.clientX,start:orbit.current,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(drag.current.id===e.pointerId)orbit.current=drag.current.start+(e.clientX-drag.current.x)*.66;}} onLostPointerCapture={()=>{drag.current.id=-1;}}/>;
}
