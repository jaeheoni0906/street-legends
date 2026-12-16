import { useEffect, useRef, useState } from 'react';
import { AudioLines, Square } from 'lucide-react';
import { soundKit } from './audio';

export default function EnginePreview({style,enabled}:{style:number;enabled:boolean}){
  const player=useRef<ReturnType<typeof soundKit>|null>(null);
  const timer=useRef(0);
  const [playing,setPlaying]=useState(false),[failed,setFailed]=useState(false);
  function release(){window.clearInterval(timer.current);timer.current=0;player.current?.dispose();player.current=null;}
  function stop(){release();setPlaying(false);}
  useEffect(()=>{
    const hidden=()=>{if(document.hidden)stop();};
    document.addEventListener('visibilitychange',hidden);
    return()=>{document.removeEventListener('visibilitychange',hidden);release();};
  },[]);
  function toggle(){
    if(player.current){stop();return;}
    let audio:ReturnType<typeof soundKit>;
    try{audio=soundKit(style);}catch{setFailed(true);return;}
    setFailed(false);setPlaying(true);player.current=audio;
    const time=performance.now();let shift=false;
    timer.current=window.setInterval(()=>{
      const t=(performance.now()-time)/1000;
      if(t>4.25){stop();return;}
      if(t>2.16&&!shift){shift=true;audio.event('shift');}
      const rpm=t<.60?850:t<2.16?850+Math.pow((t-.6)/1.56,.86)*6820:t<2.29?7600-(t-2.16)*22800:t<3.07?4650+(t-2.29)*3570:850+6350*Math.exp(-(t-3.07)*4.6);
      audio.update({rpm,load:t<.60||t>=3.08?0:t<2.16?.79:.84});
    },32);
  }
  return <div className="sl-engine-preview"><button type="button" className="sl-secondary" onClick={toggle} disabled={!enabled}>{playing?<Square size={13} aria-hidden="true"/>:<AudioLines size={16} aria-hidden="true"/>}{playing?'배기음 정지':'배기음 듣기'}</button>{(!enabled||failed)&&<p className="sl-note" role="status">{failed?'이 브라우저에서 소리를 재생할 수 없어요.':'상단 스피커 버튼으로 소리를 켜 주세요.'}</p>}</div>;
}
