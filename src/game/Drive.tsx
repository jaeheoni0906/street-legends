import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react';
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, ChevronUp, Flag, Gauge, MapPin, Pause, Play, RotateCcw, Zap } from 'lucide-react';
import * as T from 'three';
import { type Car, type Options, type Race, type specs } from './catalog';
import { graphics } from './graphics';
import { vehicle, disposeScene } from './vehicle';
import { checkpoints, makeWorld, roads } from './world';
import { controls, sim, step, type Input } from './physics';
import { soundKit } from './audio';

const cams=['추적','근접 추적','운전석','전방'];
const keys:Record<string,keyof Input>={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand',ShiftLeft:'boost',ShiftRight:'boost'};
const mapLines=roads.map(r=>r.points.map(p=>p.join(',')).join(' '));
type Result='win'|'time'|null;
type Props={car:Car;color:string;perf:ReturnType<typeof specs>;race?:Race;options:Options;onExit:()=>void;onReward:(race:Race)=>void};
const initialHud={...sim(),camera:0,elapsed:0,passed:0,best:0};

export default function Drive({car,color,perf,race,options,onExit,onReward}:Props){
  const cvs=useRef<HTMLCanvasElement>(null), game=useRef({paused:false,view:0,reset:false,retry:false}), screen=useRef<HTMLDivElement>(null);
  const keyboard=useRef(new Set<string>()), touch=useRef(new Map<number,keyof Input>()), sound=useRef<ReturnType<typeof soundKit>|null>(null);
  const [hud,Hud]=useState(initialHud),[paused,Paused]=useState(false),[error,Error]=useState(false),[result,ResultState]=useState<Result>(null);
  const reward=useEffectEvent(onReward);
  function audio(){if(!sound.current&&options.audio){try{sound.current=soundKit(car.shape[6]);}catch{/* Audio is optional. */}}}
  const playAudio=useEffectEvent(audio);
  function clear(){keyboard.current.clear();touch.current.clear();}
  function pause(){game.current.paused=!game.current.paused;Paused(game.current.paused);clear();}
  function cam(){game.current.view=(game.current.view+1)%4;Hud(h=>({...h,camera:game.current.view}));}
  const keyboardEvent=useEffectEvent((e:KeyboardEvent)=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.target instanceof HTMLButtonElement&&e.code==='Space')return;if(e.code in keys){e.preventDefault();keyboard.current.add(e.code);playAudio();}else if(['KeyC','KeyR','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat){if(e.code==='Escape')pause();if(e.code==='KeyC')cam();if(e.code==='KeyR')game.current.reset=true;}}});
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>keyboardEvent(e);const up=(e:KeyboardEvent)=>keyboard.current.delete(e.code);
    const hidden=()=>{clear();if(document.hidden){game.current.paused=true;Paused(true);}};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);document.addEventListener('visibilitychange',hidden);
    return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',hidden);sound.current?.dispose();sound.current=null;};
  },[]);

  useEffect(()=>{
    if(!cvs.current)return;
    const scene=new T.Scene();const night=options.night,rain=options.rain,low=options.low;
    const atmosphere=night?0x17243b:rain?0x6c7a8c:0xaac5d9;
    scene.background=new T.Color(atmosphere);scene.fog=new T.FogExp2(atmosphere,night?.0024:rain?.0026:.0015);scene.environmentIntensity=night?.46:rain?.81:1.03;
    const camera=new T.PerspectiveCamera(62,1,.065,1250);
    let gl:ReturnType<typeof graphics>;try{gl=graphics(cvs.current,scene,camera,low,night?.99:1.12);}catch{Error(true);return;}
    const world=makeWorld(scene,rain,night,low);
    const player=vehicle(car,color);scene.add(player.group);
    scene.add(new T.HemisphereLight(night?0x7996d0:0xe2f5ff,night?0x23334a:0x81745f,night?1.35:rain?1.68:1.86));
    const sun=new T.DirectionalLight(night?0x779bea:rain?0xcce2ed:0xffedd4,night?.55:rain?1.1:2.5);sun.castShadow=!low;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.025;sun.shadow.bias=-.00032;
    const shadow=sun.shadow.camera;shadow.left=-42;shadow.right=42;shadow.top=42;shadow.bottom=-42;shadow.far=170;scene.add(sun,sun.target);
    const sky=new T.Mesh(new T.SphereGeometry(850,28,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false, uniforms:{bottom:{value:new T.Color(atmosphere)},top:{value:new T.Color(night?0x030913:rain?0x34435e:0x438fc6)},sunColor:{value:new T.Color(night?0xa7c8ff:0xffedbf)},glow:{value:rain?0:night?.25:1}},vertexShader:'varying vec3 dir; void main(){dir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 dir;uniform vec3 bottom,top,sunColor;uniform float glow;void main(){vec3 d=normalize(dir);float f=pow(clamp(d.y*1.42,0.,1.),.66);float s=max(dot(d,normalize(vec3(-.48,.47,-.74))),0.);gl_FragColor=vec4(mix(bottom,top,f)+glow*sunColor*(pow(s,1250.)*.77+pow(s,24.)*.21),1.); #include <colorspace_fragment>\n}'.replace('; #include',';\n#include')}));sky.renderOrder=-2;scene.add(sky);
    const head=new T.SpotLight(0xc7e7ff,night?75:8,60,.46,.43,1.15);head.position.set(0,.65,-car.shape[1]-.2);head.target.position.set(0,.12,-29);player.group.add(head,head.target);
    const contact=document.createElement('canvas');contact.width=contact.height=64;const contactBrush=contact.getContext('2d')!;const falloff=contactBrush.createRadialGradient(32,32,5,32,32,32);falloff.addColorStop(0,'#06090db8');falloff.addColorStop(.63,'#06090d7e');falloff.addColorStop(1,'#06090d00');contactBrush.fillStyle=falloff;contactBrush.fillRect(0,0,64,64);
    const shadowContact=new T.Mesh(new T.PlaneGeometry(3.7,6.5),new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false, polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));shadowContact.rotation.x=-Math.PI/2;scene.add(shadowContact);
    const lampGlow=new T.PointLight(0xff173f,0,8,2);lampGlow.position.set(0,.56,car.shape[1]+.4);player.group.add(lampGlow);
    const marker=new T.Group(), markMat=new T.MeshBasicMaterial({color:0x36f0c7,transparent:true,opacity:.82,depthWrite:false});
    const ring=new T.Mesh(new T.TorusGeometry(7.4,.18,6,32),markMat);ring.rotation.x=Math.PI/2;ring.position.y=.24;marker.add(ring);for(const x of [-7,7]){const pillar=new T.Mesh(new T.CylinderGeometry(.15,.34,10,8),markMat);pillar.position.set(x,5,0);marker.add(pillar);}scene.add(marker);
    let rainObject:T.LineSegments|null=null,rainPos:Float32Array|null=null;
    if(rain){const n=low?190:460;rainPos=new Float32Array(n*6);for(let i=0;i<n;i++){const j=i*6;rainPos[j]=(Math.random()-.5)*60;rainPos[j+1]=Math.random()*27;rainPos[j+2]=(Math.random()-.5)*55;}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(rainPos,3));rainObject=new T.LineSegments(g,new T.LineBasicMaterial({color:0xb9d8ed,opacity:.37,transparent:true,depthWrite:false}));rainObject.frustumCulled=false;scene.add(rainObject);}
    const smokeGeo=new T.BufferGeometry(), ps=new Float32Array(40*3), smoky=new Float32Array(40), smoke=new T.Points(smokeGeo,new T.PointsMaterial({color:rain?0xc2d4df:0xe6e5e2,size:.79,transparent:true,opacity:.29,depthWrite:false}));smokeGeo.setAttribute('position',new T.BufferAttribute(ps,3));ps.fill(-1000);smoke.frustumCulled=false;scene.add(smoke);
    const drivePath=race?checkpoints[race.id]??[]:[];
    const want=new T.Vector3(), look=new T.Vector3(), focus=new T.Vector3(), fx=new T.Vector3(), rt=new T.Vector3();
    const pressed=controls();let auto=sim(race?.id), tick=0, latest=performance.now(), time=0, best=0, cp=0, end:Result=null, frame=0, hudClock=0, spin=0, puff=0, smokeClock=0, signal=-1, cameraReady=false, average=.02, adaptive=0, lastRender=0;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function render(now:number){
      const dt=Math.min(.24,Math.max(.001,(now-latest)/1000));latest=now;
      if(!low&&!gl.software){average+=(dt-average)*.05;if(adaptive<2&&tick>1.8+adaptive*3&&average>.069){adaptive++;gl.renderer.setPixelRatio(adaptive===1?1:.72);gl.renderer.setSize(cvs.current!.clientWidth,cvs.current!.clientHeight,false);if(adaptive===2){sun.castShadow=false;gl.renderer.shadowMap.enabled=false;}}}
      const control=game.current;
      if(control.retry){control.retry=false;control.paused=false;time=0;best=0;cp=0;end=null;cameraReady=false;auto=sim(race?.id);}
      if(control.reset){control.reset=false;const {distance,drift}=auto;auto={...sim(race?.id),distance,drift};if(race&&drivePath.length&&!end)cp=0;cameraReady=false;}
      for(const k of Object.keys(pressed) as (keyof Input)[])pressed[k]=false;
      for(const key of keyboard.current){const k=keys[key];if(k)pressed[k]=true;}
      for(const k of touch.current.values())pressed[k]=true;
      const stopped=control.paused||!!end;
      if(!stopped){
        const preHit=auto.hit,preLand=auto.land,preRatio=auto.ratio;
        const slices=Math.ceil(dt*85);for(let j=0;j<slices;j++)step(auto,pressed,perf,dt/slices,rain);
        if(auto.hit>.1&&preHit===0)sound.current?.event('hit');if(auto.land>.1&&preLand===0)sound.current?.event('land');if(preRatio&&preRatio!==auto.ratio&&auto.speed>35)sound.current?.event('shift');
        time+=dt;best=Math.max(best,auto.speed);
        const target=drivePath[cp];if(target&&Math.hypot(target[0]-auto.x,target[1]-auto.z)<13)cp++;
        if(race){const done=drivePath.length?cp>=drivePath.length:race.id==='speed'?best>=race.target:auto.drift>=race.target;
          if(done){end='win';ResultState(end);reward(race);}else if(time>=race.time){end='time';ResultState(end);}}
      }
      sound.current?.update({rpm:auto.rpm,load:pressed.gas?Math.max(.46,.82-.28*auto.slip)+(auto.boosting?.13:0):0,slip:auto.slip,speed:auto.speed/3.6,brake:pressed.brake,paused:stopped,cabin:control.view===2,boost:auto.boosting});
      tick+=dt;hudClock+=dt;
      if(hudClock>.085){hudClock=0;Hud({...auto,camera:control.view,elapsed:time,passed:cp,best});}
      const phase=Math.floor(tick/8)%3;if(phase!==signal){signal=phase;world.signals.forEach((group,i)=>group.forEach(m=>{m.emissiveIntensity=i===[0,2,1][signal]?2.4:.06;}));}
      marker.visible=!!drivePath[cp]&&!end;if(marker.visible){marker.position.set(drivePath[cp][0],0,drivePath[cp][1]);markMat.opacity=.66+Math.sin(tick*3)*.15;}
      player.group.position.set(auto.x,auto.y+.025,auto.z);player.group.rotation.y=auto.yaw;
      shadowContact.position.set(auto.x,.053+auto.ground,auto.z);shadowContact.rotation.z=-auto.yaw;shadowContact.material.opacity=Math.max(.12,1-auto.y*.38);
      player.chassis.rotation.z=T.MathUtils.lerp(player.chassis.rotation.z,auto.steer*Math.min(.079,auto.speed*.0011),dt*5);
      player.chassis.rotation.x=T.MathUtils.lerp(player.chassis.rotation.x,auto.air?-auto.vy*.025:pressed.brake?.075:pressed.gas?-.035:0,dt*5);
      player.tail.emissiveIntensity=pressed.brake||pressed.hand?4.1:night?1.65:.70;player.head.emissiveIntensity=night?2.1:.8;lampGlow.intensity=night&&pressed.brake?10:0;
      spin+=stopped?0:(auto.gear==='R'?-1:1)*auto.speed/3.6*dt/player.radius;
      for(const wheel of player.wheels){wheel.axle.rotation.x=-spin;wheel.hub.rotation.y=wheel.front?auto.steer*.39:0;}
      smokeClock+=dt;
      if(!stopped&&smokeClock>.055&&auto.slip>.42&&auto.speed>25&&!auto.air){smokeClock=0;const j=(puff++%smoky.length);ps[j*3]=auto.x+Math.sin(auto.yaw)*1.6;ps[j*3+1]=.29;ps[j*3+2]=auto.z+Math.cos(auto.yaw)*1.6;smoky[j]=1.1;}
      for(let i=0;i<smoky.length;i++)if(smoky[i]>0){smoky[i]-=dt;ps[i*3+1]+=dt*.62;if(smoky[i]<=0)ps[i*3+1]=-1000;}smokeGeo.attributes.position.needsUpdate=true;
      const view=control.view;
      fx.set(-Math.sin(auto.yaw),0,-Math.cos(auto.yaw));rt.set(-fx.z,0,fx.x);
      const framing=camera.aspect<.83?1.19:1;
      want.copy(player.group.position);look.copy(player.group.position);
      if(view===0){want.addScaledVector(fx,-(7.4+auto.speed*.006)*framing);want.y+=3.35*framing;look.addScaledVector(fx,3);look.y+=.95;}
      if(view===1){want.addScaledVector(fx,-4.8*framing);want.y+=2.02*framing;look.addScaledVector(fx,4.8);look.y+=.95;}
      if(view===2){want.addScaledVector(rt,-.32);want.addScaledVector(fx,.20-car.shape[4]);want.y+=car.shape[2]-.15;look.copy(want).addScaledVector(fx,37);look.y+=.12;}
      if(view===3){want.addScaledVector(fx,car.shape[1]+.21);want.y+=.65;look.copy(want).addScaledVector(fx,26);look.y+=.41;}
      if(options.shake&&!reduce){const vib=auto.hit*.17+auto.land*.12+(auto.rough?auto.speed*.0014:0)+(auto.boosting?.013:0);want.y+=Math.sin(tick*64)*vib;want.addScaledVector(rt,Math.cos(tick*51)*vib*.66);}
      if(!cameraReady){camera.position.copy(want);focus.copy(look);cameraReady=true;}
      else{camera.position.lerp(want,1-Math.exp(-dt*(view>1?14:8.1)));focus.lerp(look,1-Math.exp(-dt*(view>1?18:9)));}
      camera.lookAt(focus);
      const fov=(view===2?67:60)+Math.min(13,auto.speed/24)+(auto.boosting?4:0)+(camera.aspect<.83?4:0); if(Math.abs(fov-camera.fov)>.025){camera.fov+=(fov-camera.fov)*Math.min(1,dt*6);camera.updateProjectionMatrix();}
      player.group.visible=view!==3;
      sky.position.copy(camera.position);sun.position.set(auto.x-26,52,auto.z-35);sun.target.position.set(auto.x,0,auto.z);
      if(rainObject&&rainPos){for(let j=0;j<rainPos.length;j+=6){rainPos[j+1]-=dt*25;if(rainPos[j+1]<0)rainPos[j+1]+=27;rainPos[j+3]=rainPos[j]+.14;rainPos[j+4]=rainPos[j+1]-.65;rainPos[j+5]=rainPos[j+2]+.08;}rainObject.position.set(auto.x,0,auto.z);rainObject.geometry.attributes.position.needsUpdate=true;}
      if(now-lastRender>(stopped?115:gl.software?30:0)){gl.renderer.render(scene,camera);lastRender=now;}frame=requestAnimationFrame(render);
    }
    frame=requestAnimationFrame(render);
    return()=>{cancelAnimationFrame(frame);disposeScene(scene);sun.shadow.dispose();gl.dispose();};
  },[car,color,perf,race,options]);

  const hold=(action:keyof Input)=>(e:PointerEvent<HTMLButtonElement>)=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);touch.current.set(e.pointerId,action);audio();};
  const lift=(e:PointerEvent<HTMLButtonElement>)=>touch.current.delete(e.pointerId);
  const mobile=(label:string,action:keyof Input,icon:React.ReactNode)=> <button key={action} className={`sl-touch-btn sl-touch-${action}`} aria-label={label} onPointerDown={hold(action)} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();touch.current.set(-1,action);audio();}}} onKeyUp={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();touch.current.delete(-1);}}} onBlur={()=>touch.current.delete(-1)}>{icon}<span>{label}</span></button>;
  const retry=()=>{game.current.retry=true;Paused(false);ResultState(null);clear();screen.current?.focus();};
  const next=race&&checkpoints[race.id]?.[hud.passed];
  const progress=race?(race.id==='speed'?Math.round(hud.best):race.id==='drift'?Math.floor(hud.drift):hud.passed):0;
  return <div className="sl-drive" ref={screen} tabIndex={-1}>
    <canvas className="sl-canvas" ref={cvs} aria-label="3D 도로 주행 화면" onPointerDown={audio}/>
    <div className="sl-drive-vignette" aria-hidden="true"/>
    <header className="sl-drive-top"><div className="sl-drive-name"><span><i/> {race?race.en:'FREE DRIVE'}</span><b translate="no">{car.name}</b></div><div className="sl-drive-actions"><button className="sl-icon" title="카메라 변경 (C)" aria-label="카메라 변경" onClick={cam}><Camera size={19}/></button><button className="sl-icon" title="차량 위치 초기화 (R)" aria-label="차량 위치 초기화" onClick={()=>{game.current.reset=true;screen.current?.focus();}}><RotateCcw size={17}/></button><button className="sl-icon" title="일시정지 (Esc)" aria-label={paused?'계속 주행':'일시정지'} onClick={pause}>{paused?<Play size={17}/>:<Pause size={17}/>}</button></div></header>
    {race&&<div className="sl-race-hud"><Flag size={15}/><span>{Math.ceil(Math.max(0,race.time-hud.elapsed))}초</span><b>{progress} / {race.target}{race.id==='speed'?' km/h':race.id==='drift'?'점':''}</b>{next&&<span>{Math.round(Math.hypot(next[0]-hud.x,next[1]-hud.z))} m</span>}</div>}
    <div className="sl-camera-label"><Camera size={14}/> <span>{cams[hud.camera]}</span></div>
    <div className="sl-minimap"><div><MapPin size={13}/> COAST CITY</div><svg viewBox="-700 -680 990 1360" aria-label="도시 미니맵" role="img"><rect x="257" y="-680" width="33" height="1360" fill="#153645"/>{mapLines.map((p,i)=><polyline key={i} points={p} fill="none" stroke="#78949d" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>)}{next&&<circle cx={next[0]} cy={next[1]} r="26" fill="#0fb697"/>}<path d="M 0 -29 L 21 22 L 0 14 L -21 22 Z" fill="#70ffeb" stroke="#0b232e" strokeWidth="5" transform={`translate(${hud.x} ${hud.z}) rotate(${hud.yaw*180/Math.PI})`}/></svg></div>
    <div className="sl-controls"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 주행</span><span><kbd>Space</kbd> 핸드브레이크</span><span><kbd>Shift</kbd> 부스트</span><span><kbd>C</kbd> 카메라</span><span><kbd>R</kbd> 초기화</span><span><kbd>Esc</kbd> 정지</span></div>
    <section className="sl-dashboard" aria-label="디지털 계기판"><div className="sl-tach-head"><Gauge size={14}/> RPM <span>{Math.round(hud.rpm/100)*100}</span></div><div className="sl-tach" aria-hidden="true">{Array.from({length:20},(_,i)=><i key={i} className={hud.rpm/450>i?'sl-lit':''}/>)}</div><div className="sl-speed-row"><span className="sl-gear" aria-label={`기어 ${hud.gear}`}>{hud.gear}</span><strong className="sl-speed" aria-label={`현재 속도 ${Math.round(hud.speed)} km/h`}>{String(Math.round(hud.speed)).padStart(3,'0')}</strong><small>KM/H</small></div><div className="sl-dash-foot"><span><Zap size={13}/> <i><b style={{width:`${hud.boost}%`}}/></i> {Math.round(hud.boost)}%</span><span>{(hud.distance/1000).toFixed(2)} km</span></div>{hud.rough&&<div className="sl-surface">오프로드 · 접지력 감소</div>}{hud.slip>.52&&hud.speed>27&&<div className="sl-drift">DRIFT +{Math.floor(hud.drift)}</div>}</section>
    <div className="sl-touch sl-touch-left">{mobile('좌회전','left',<ChevronLeft/>)}{mobile('우회전','right',<ChevronRight/>)}{mobile('핸드브레이크','hand',<span className="sl-hand-icon">P</span>)}</div>
    <div className="sl-touch sl-touch-right">{mobile('부스트','boost',<Zap/>)}{mobile('브레이크','brake',<span className="sl-hand-icon">■</span>)}{mobile('가속','gas',<ChevronUp/>)}</div>
    {(paused||result||error)&&<div className="sl-drive-overlay"><section className="sl-panel sl-pause" aria-label={error?'그래픽 안내':result?'레이스 결과':'일시정지'}><span className="sl-eyebrow"><i/> STREET LEGENDS</span><h1>{error?'3D 화면을 열 수 없어요':result==='win'?'레이스 완료':result==='time'?'시간 초과':'일시정지'}</h1>{error?<p>브라우저의 그래픽 가속을 켜고 다시 시도해 주세요.</p>:result==='win'?<p>보상 <b>+{race?.prize.toLocaleString('ko-KR')} CR</b>을 받았어요.</p>:result==='time'?<p>다시 도전해 보세요. 이번 주행에는 보상이 없어요.</p>:<p>주행을 이어가거나 차고로 돌아갈 수 있어요.</p>}{!error&&<button className="sl-primary" onClick={result?retry:()=>{pause();screen.current?.focus();}}><Play size={16}/>{result?'다시 도전':'계속 주행'}</button>}<button className="sl-secondary" onClick={onExit}><ArrowLeft size={15}/> 차고로 돌아가기</button></section></div>}
  </div>;
}
