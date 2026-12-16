// Original, procedural sound. One waveform period represents a four-stroke 720° cycle.
// Bank order, resonance, and outlet filtering are voiced for the game's archetypes,
// not recorded from or presented as authentic recordings of specific marques.
export type EngineVoice={cylinders:number;layout:'flat'|'inline'|'flat-v'|'cross-v'|'split-v'|'v'|'w';resonance:number;edge:number;boost:number;redline:number};
export const engineVoices:readonly EngineVoice[]=[
  {cylinders:6,layout:'flat',resonance:206,edge:1.02,boost:0,redline:8900},
  {cylinders:12,layout:'v',resonance:287,edge:1.29,boost:0,redline:8500},
  {cylinders:8,layout:'flat-v',resonance:241,edge:1.15,boost:.64,redline:7900},
  {cylinders:8,layout:'flat-v',resonance:189,edge:.87,boost:.86,redline:8200},
  {cylinders:6,layout:'v',resonance:142,edge:.83,boost:.86,redline:7100},
  {cylinders:8,layout:'cross-v',resonance:116,edge:.84,boost:0,redline:6500},
  {cylinders:6,layout:'inline',resonance:165,edge:.74,boost:.73,redline:7200},
  {cylinders:8,layout:'cross-v',resonance:131,edge:.71,boost:.65,redline:7000},
  {cylinders:10,layout:'split-v',resonance:258,edge:1.33,boost:0,redline:8650},
  {cylinders:16,layout:'w',resonance:146,edge:.63,boost:1,redline:6800},
];
export type EngineInput={rpm:number;load:number;slip?:number;speed?:number;brake?:boolean;paused?:boolean;cabin?:boolean;boost?:boolean};
type Shot='start'|'shift'|'hit'|'land'|'lift';
const TAU=2*Math.PI;
const limit=(s:number,max=1)=>Math.max(0,Math.min(max,s));
function bankOrder(voice:EngineVoice){
  switch(voice.layout){
    case 'cross-v': return [0,1,1,0,1,0,0,1];
    case 'flat-v': return [0,1,0,1,0,1,0,1];
    case 'flat': return [0,1,0,1,0,1];
    case 'split-v': return [0,1,0,1,0,1,1,0,1,0];
    case 'w': return [0,1,1,0,1,0,0,1,1,0,0,1,0,1,1,0];
    case 'inline':return [0,0,1,1,1,0];
    default:return Array.from({length:voice.cylinders},(_,i)=>i%2);
  }
}

export function harmonics(voice:EngineVoice, bank:number, pull:boolean){
  const count=voice.cylinders, order=bankOrder(voice), real=new Float32Array(81), imag=new Float32Array(real.length);
  for(let n=1;n<real.length;n++){
    let x=0,y=0;
    for(let i=0;i<count;i++){
      const side=order[i];
      const uneven=voice.layout==='split-v'?(i%2?.16:-.16):0;
      const manifold=(side===bank?0:1)*(.022+bank*.012)+.006*Math.sin(i*2.63);
      const phase=TAU*n*((i+uneven)/count+manifold), level=(side===bank?1:pull?.23:.32)*(1+.15*Math.cos(i*2.11+bank));
      x+=Math.cos(phase)*level;y-=Math.sin(phase)*level;
    }
    // A short pressure pulse and longer rarefaction approximate gas leaving the collector.
    const pulse=Math.exp(-((n/(count*(pull?2.05:1.36)))**2)*.96);
    const width=.76+n/count*(pull?.29:.44), hollow=(.34+.66*limit(n/(count*.51)));
    const weights=pulse*hollow/(width*count)*(n===count?1.16:1);
    const delay=Math.atan(n/count*(pull?.74:1.34));
    real[n]=(x*Math.cos(delay)-y*Math.sin(delay))*weights;
    imag[n]=(y*Math.cos(delay)+x*Math.sin(delay))*weights;
  }
  return {real,imag};
}

export function soundKit(style:number, provided?:AudioContext){
  const voice=engineVoices[style]??engineVoices[0];
  const ctx=provided??new AudioContext();
  if(ctx.state!=='running')void ctx.resume().catch(()=>{});
  const master=ctx.createGain(), compressor=ctx.createDynamicsCompressor();
  compressor.threshold.value=-17;compressor.knee.value=17;compressor.ratio.value=4;compressor.attack.value=.012;compressor.release.value=.16;
  master.gain.value=.58;master.connect(compressor).connect(ctx.destination);
  const outlet=ctx.createBiquadFilter(), cabinet=ctx.createBiquadFilter(), presence=ctx.createBiquadFilter(), cutoff=ctx.createBiquadFilter(), gate=ctx.createGain();
  outlet.type='highpass';outlet.frequency.value=42;outlet.Q.value=.52;
  cabinet.type='peaking';cabinet.frequency.value=voice.resonance;cabinet.Q.value=1.12;cabinet.gain.value=5.5;
  presence.type='peaking';presence.frequency.value=voice.resonance*3.05;presence.gain.value=3.6;presence.Q.value=.81;
  cutoff.type='lowpass';cutoff.frequency.value=520;cutoff.Q.value=.42;
  gate.gain.value=0;outlet.connect(cabinet).connect(presence).connect(cutoff).connect(gate).connect(master);
  const mix=[ctx.createGain(),ctx.createGain()];mix.forEach(m=>{m.gain.value=0;m.connect(outlet);});
  const voices=[0,1].flatMap(bank=>[false,true].map((pull,j)=>{
    const o=ctx.createOscillator(),p=ctx.createStereoPanner(),wave=harmonics(voice,bank,pull);
    o.setPeriodicWave(ctx.createPeriodicWave(wave.real,wave.imag));o.frequency.value=4.5;p.pan.value=bank===0?-.23:.23;
    o.connect(p).connect(mix[j]);return o;
  }));
  const noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate), data=noiseBuffer.getChannelData(0);
  let drift=0,seed=437188;
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=seed/2147483648-1;drift=.82*drift+n*.18;data[i]=n*.62+drift*.38;}
  const noise=ctx.createBufferSource();noise.buffer=noiseBuffer;noise.loop=true;
  const scrub=(type:BiquadFilterType,f:number,Q:number)=>{const filter=ctx.createBiquadFilter(),amp=ctx.createGain();filter.type=type;filter.frequency.value=f;filter.Q.value=Q;amp.gain.value=0;noise.connect(filter).connect(amp).connect(master);return{filter,amp};};
  const road=scrub('lowpass',270,.62), skid=scrub('bandpass',1720,.86), intake=scrub('bandpass',680,1.18), wastegate=scrub('bandpass',1780,2.2);
  const spool=ctx.createOscillator(),spoolGain=ctx.createGain();spool.type='sine';spoolGain.gain.value=0;spool.connect(spoolGain).connect(master);
  const now=ctx.currentTime;voices.forEach(o=>o.start(now));noise.start(now);spool.start(now);
  let crankAt=now, cut=now, throttle=0, lastRpm=850, lastShot=-1, dead=false;
  function burst(t:number,f:number,volume:number,tail:number,q=.74){
    const o=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), vol=ctx.createGain();
    o.buffer=noiseBuffer;filter.type='lowpass';filter.frequency.setValueAtTime(f,t);filter.frequency.exponentialRampToValueAtTime(Math.max(110,f*.29),t+tail);filter.Q.value=q;
    vol.gain.setValueAtTime(.001,t);vol.gain.exponentialRampToValueAtTime(volume,t+.006);vol.gain.exponentialRampToValueAtTime(.001,t+tail);
    o.connect(filter).connect(vol).connect(master);o.start(t,((t*9)%1+1)%1);o.stop(t+tail+.013);o.onended=()=>{o.disconnect();filter.disconnect();vol.disconnect();};
  }
  function event(kind:Shot){
    if(dead)return;const t=ctx.currentTime;
    if(kind==='start'){
      crankAt=t;for(let i=0;i<3;i++)burst(t+i*.071,680+i*145,.10+i*.032,.123);
    }else if(kind==='shift'){
      cut=t+.16;burst(t,450,.125,.09);if(lastRpm>3900){burst(t+.077,960+voice.edge*420,.22,.125);if(voice.boost>.4)burst(t+.11,2460,.12*voice.boost,.16,1.8);}
    }else if(kind==='lift'){
      if(t-lastShot<.43||lastRpm<3200)return;lastShot=t;burst(t,1050,.17,.10);if(lastRpm>5600)burst(t+.073,880,.106,.085);if(voice.boost>.4)burst(t+.028,2900,.14*voice.boost,.22,1.75);
    }else burst(t,kind==='hit'?700:370,kind==='hit'?.34:.20,kind==='hit'?.22:.13);
  }
  event('start');
  return {event, update(input:EngineInput){
    if(dead)return;
    const t=ctx.currentTime, elapsed=t-crankAt, paused=!!input.paused;
    const rpm=850+(input.rpm-850)*(voice.redline-850)/8100;
    const between=t<cut, load=limit(input.load), speed=input.speed??0, slip=input.slip??0, inCabin=!!input.cabin;
    if(throttle>.47&&load<.18&&!paused)event('lift');throttle=load;lastRpm=rpm;
    const set=(p:AudioParam,val:number,tau=.064)=>p.setTargetAtTime(val,t,tau);
    let firing=rpm;
    if(elapsed<.42){const a=elapsed/.42;firing=485+a*680+Math.sin(a*12)*75;}
    else if(elapsed<.75)firing=Math.max(rpm,850+650*(1-(elapsed-.42)/.33));
    firing+=Math.sin(t*34)*Math.max(3,35*(1-rpm/4200))+Math.sin(t*19)*11;
    if(between)firing*=.966;
    voices.forEach((o,i)=>set(o.frequency,Math.max(3,firing/120)*(i>1?1.002:.998),.042));
    set(mix[0].gain,.218*(1-.72*load));set(mix[1].gain,(.016+.325*load)*(between?.24:1),.033);
    set(gate.gain,paused?0:(inCabin?.86:1)*(elapsed<.18?.56:1),.043);
    set(cutoff.frequency,(300+rpm*(load?.22:.11)*voice.edge+load*490)*(inCabin?.57:1));
    set(cabinet.gain,3.1+load*2.6);set(presence.gain,inCabin?-2:2.6+3.4*load);
    set(intake.filter.frequency,295+rpm*.143, .075);set(intake.amp.gain,paused?0:load*limit(rpm/6500)*.119*(inCabin?1.41:.83));
    set(road.filter.frequency,205+Math.min(370,speed*6));set(road.amp.gain,paused?0:limit(speed/77)*.136*(inCabin?.68:1));
    set(skid.filter.frequency,slip>.2?1480+760*slip:730);set(skid.amp.gain,paused?0:limit(slip*.235+(input.brake?.041:0))*limit(speed/12));
    const pressure=Math.max(0,rpm-2180)/Math.max(1,voice.redline-2180);
    set(spool.frequency,653+pressure*1870,.17);set(spoolGain.gain,paused?0:voice.boost*pressure*load*(input.boost?.039:.022),.20);
    set(wastegate.amp.gain,paused?0:voice.boost*pressure*load*.04);
  }, dispose(){if(!dead){dead=true;void ctx.close().catch(()=>{});}}};
}
