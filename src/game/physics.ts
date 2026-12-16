import type { specs } from './catalog';
import { collision, rampAt, startFor, surface } from './world';

export type Input = { gas:boolean; brake:boolean; left:boolean; right:boolean; hand:boolean; boost:boolean };
export const controls=():Input=>({gas:false,brake:false,left:false,right:false,hand:false,boost:false});
export const sim = (race?:string) => ({...startFor(race), vx:0,vz:0, steer:0, y:0,vy:0,air:false,ground:0,boost:100,distance:0,drift:0,speed:0,slip:0,rpm:850,gear:'P',ratio:0,boosting:false,rough:false,hit:0,land:0});
export type Sim=ReturnType<typeof sim>;
export function step(s:Sim,k:Input,p:ReturnType<typeof specs>,dt:number,rain:boolean){
  let fx=-Math.sin(s.yaw), fz=-Math.cos(s.yaw);
  let along=s.vx*fx+s.vz*fz;
  const magnitude=Math.hypot(s.vx,s.vz), pavement=surface(s.x,s.z);
  const max=p.speed/3.6;
  const reverse=k.brake&&!k.gas&&along<.55;
  s.boosting=k.gas&&k.boost&&s.boost>.3&&pavement&&!s.air;
  if(s.boosting)s.boost=Math.max(0,s.boost-dt*(24-p.turbo*2));else if(!k.boost)s.boost=Math.min(100,s.boost+dt*9);
  const steering=Number(k.left)-Number(k.right);
  s.steer+=(steering-s.steer)*Math.min(1,dt*(8+p.suspension));
  const response=(.68+p.steer/179)*(1-.69*Math.min(1,magnitude/max));
  const steeringForce=s.steer*response*Math.min(1,magnitude/9)*(k.hand?1.43:1)*(s.air?.23:1)*(along<-.2?-1:1);
  s.yaw+=steeringForce*dt;
  fx=-Math.sin(s.yaw);fz=-Math.cos(s.yaw);
  along=s.vx*fx+s.vz*fz;
  const rx=-fz, rz=fx;
  let sideways=s.vx*rx+s.vz*rz;
  const hard=Math.abs(s.steer)*magnitude>26;
  const sliding=k.hand||hard;
  const grip=(sliding?(k.hand?1.28:2.25):9.6)*(pavement?1:.59)*(rain?.72:1)+p.tire*.42;
  if(!s.air){
    sideways*=Math.exp(-dt*grip);
    if(k.gas){const engine=27.78/p.accel*1.11;along+=dt*(along<0?engine*1.44:engine*Math.max(.3,1-.7*(along/max)**2.1))*(pavement?1:.61)*(rain?.96:1);}
    if(k.brake&&!reverse){along=Math.max(0,along-dt*(8+p.brake*.151)*(rain?.85:1));}
    if(reverse)along=Math.max(-10,along-dt*4.8);
    if(s.boosting)along+=dt*(9.1+p.turbo*.9);
    const drag=(pavement?.026:.30)*(rain?1.06:1)+(k.hand?.17:0);
    along*=Math.exp(-drag*dt);
    if(!k.gas&&!k.brake){const friction=(pavement?.62:2.7)*dt;along=Math.sign(along)*Math.max(0,Math.abs(along)-friction);}
    along=Math.min(along,s.boosting?max*1.055:max);
    if(!pavement&&along>21)along=Math.max(21,along-dt*8);
  }
  s.vx=fx*along+rx*sideways;s.vz=fz*along+rz*sideways;
  const nx=s.x+s.vx*dt,nz=s.z+s.vz*dt;
  s.hit=Math.max(0,s.hit-dt*2.8);s.land=Math.max(0,s.land-dt*4);
  if(collision(nx,nz)){
    if(magnitude>2&&s.hit===0)s.hit=Math.min(1,magnitude/17)+.2;
    const cx=collision(nx,s.z),cz=collision(s.x,nz);
    if(!cx&&cz)s.x=nx;if(!cz&&cx)s.z=nz;
    s.vx*=cx||!cz?-.25:.65;s.vz*=cz||!cx?-.25:.65;
  }else{s.x=nx;s.z=nz;s.distance+=Math.hypot(s.vx,s.vz)*dt;}
  const ground=rampAt(s.x,s.z);
  if(!s.air&&s.ground>.22&&ground<s.ground-.17&&magnitude>7){s.air=true;s.vy=Math.min(7,2.1+magnitude*.14);}
  if(s.air){s.vy-=11.8*dt;s.y+=s.vy*dt;if(s.y<=ground){s.y=ground;s.air=false;s.land=Math.min(1,Math.abs(s.vy)/7)/(1+p.suspension*.16);s.vy=0;}}
  else s.y+=(ground-s.y)*Math.min(1,dt*(18+p.suspension*2));
  s.ground=ground;s.speed=Math.hypot(s.vx,s.vz)*3.6;
  s.slip=Math.min(1,Math.abs(sideways)/7);
  if(sliding&&s.speed>22&&s.slip>.24&&!s.air&&!s.hit)s.drift+=s.slip*s.speed*dt*(k.hand?2.3:1.22);
  s.rough=!pavement;
  const ratios=[0,58,102,149,205,267,999];const speed=Math.max(0,along)*3.6;
  s.ratio=ratios.findIndex((v,i)=>i>0&&speed<v);s.gear=along<-.25?'R':s.speed<1? (k.gas?'D':'P'):!k.gas&&s.speed<6?'N':'D';
  const t=(speed-ratios[s.ratio-1])/(ratios[s.ratio]-ratios[s.ratio-1]);
  s.rpm+=(Math.min(8950,s.gear==='R'?1050+s.speed*110:s.gear==='P'?850:1900+Math.max(0,t)*(s.ratio===6?13000:6400)+(k.gas?440:0))-s.rpm)*Math.min(1,dt*8);
}
