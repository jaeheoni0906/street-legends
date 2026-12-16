import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, CarFront, ChevronLeft, ChevronRight, CircleHelp, Coins, Flag, Layers3, LockKeyhole, Play, RotateCcw, Settings, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { cars, loadSave, paints, races, specs, upgrades, type Options, type Race } from '../game/catalog';
import EnginePreview from '../game/EnginePreview';
import '../game/interface.css';

const Showroom=lazy(()=>import('../game/Showroom'));
const Drive=lazy(()=>import('../game/Drive'));
const menus = [ ['PLAY', Play, 'garage'], ['GARAGE', CarFront, 'garage'], ['CAR COLLECTION', Layers3, 'collection'], ['TUNING', SlidersHorizontal, 'tuning'], ['RACE', Flag, 'race'], ['SETTINGS', Settings, 'settings'] ] as const;
type Page = 'home'|'garage'|'collection'|'tuning'|'race'|'settings';
const pages:Page[]=['home','garage','collection','tuning','race','settings'];
const currentPage=()=>{const p=new URLSearchParams(location.search).get('menu') as Page; return pages.includes(p)?p:'home';};
const number=new Intl.NumberFormat('ko-KR');
const baseMods:number[]=[];
const Credit=({value}:{value:number})=><><Coins size={15} aria-hidden="true"/> {number.format(value)} <small>CR</small></>;

export default function Home() {
  const [save,setSave]=useState(loadSave);
  const [page,setPage]=useState<Page>(currentPage);
  const [drive,setDrive]=useState<{race?:Race}|null>(null);
  const [message,setMessage]=useState('');
  const [angle,setAngle]=useState(0);
  const [raceChoice,setRaceChoice]=useState<Race>();
  const idx=save.selected, car=cars[idx]??cars[0], color=save.colors[idx]??car.paint, owned=save.owned.includes(idx), mods=save.mods[idx]??baseMods;
  const perf=useMemo(()=>specs(car,mods),[car,mods]);
  useEffect(()=>{try {localStorage.setItem('street-legends-v1',JSON.stringify(save));} catch { /* Session remains playable. */ }},[save]);
  useEffect(()=>{const pop=()=>{setDrive(null);setPage(currentPage());};window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop);},[]);
  function nav(to:Page){if(page!==to){const u=new URL(location.href);if(to==='home')u.searchParams.delete('menu');else u.searchParams.set('menu',to);history.pushState(null,'',u);setPage(to);window.scrollTo(0,0);}setMessage('');}
  function pick(i:number){setSave(s=>({...s, selected:(i+cars.length)%cars.length}));setAngle(0);setMessage('');}
  function open(to:Page){if(to!=='garage')setRaceChoice(undefined);nav(to);}
  function buy(){if(owned||save.credit<car.cost)return;setSave(s=>({...s,credit:s.credit-car.cost,owned:[...s.owned,idx]}));setMessage(`${car.model} 차량을 구입했어요.`);}
  function tune(i:number){const level=mods[i]??0,cost=(level+1)*650;if(!owned||level===3||save.credit<cost)return;const next=Array.from({length:5},(_,k)=>(mods[k]??0)+(k===i?1:0));setSave(s=>({...s,credit:s.credit-cost,mods:{...s.mods,[idx]:next}}));setMessage(`${upgrades[i][0]} ${level+1}단계를 적용했어요.`);}
  function toggle(key:keyof Options){setSave(s=>({...s,options:{...s.options,[key]:!s.options[key]}}));}
  function reward(race:Race){setSave(s=>({...s,credit:s.credit+race.prize,records:{...s.records,[race.id]:(s.records[race.id]??0)+1}}));}
  if(drive)return <Suspense fallback={<div className="sl-loading">도로 준비 중…</div>}><Drive car={car} color={color} perf={perf} race={drive.race} options={save.options} onExit={()=>setDrive(null)} onReward={reward}/></Suspense>;
  return <div className="sl" data-ground="dark">
    <a className="sl-skip" href="#sl-main">본문으로 건너뛰기</a>
    <header className="sl-header"><div className="sl-header-in">
      <button className="sl-brand" onClick={()=>open('home')} aria-label="STREET LEGENDS 메인 메뉴"><i className="sl-mark" aria-hidden="true"><i/><i/><i/></i><span>STREET<span>LEGENDS</span><small>DRIVING SIMULATOR</small></span></button>
      <div className="sl-header-actions"><span className="sl-credit" aria-label={`보유 크레딧 ${number.format(save.credit)}`}><Credit value={save.credit}/></span><button className="sl-icon" aria-label={save.options.audio?'소리 끄기':'소리 켜기'} onClick={()=>toggle('audio')}>{save.options.audio?<Volume2 size={18}/>:<VolumeX size={18}/>}</button><button className="sl-icon" aria-label="설정" onClick={()=>open('settings')}><Settings size={18}/></button></div>
    </div></header>
    <main id="sl-main" className="sl-main">
    {page==='home' ? <>
      <section className="sl-hero" aria-label="스트리트 레전드 전시장">
        <img className="sl-hero-img" src="/showroom.webp" width="1344" height="768" alt="청록색 조명이 비추는 전시장에 전시된 은백색 스포츠카" fetchPriority="high"/>
        <div className="sl-hero-shade"/>
        <div className="sl-hero-copy">
          <div className="sl-eyebrow"><i/> THE OPEN ROAD AWAITS</div>
          <h1 translate="no">STREET<br/><span>LEGENDS</span></h1>
          <p>나만의 스포츠카. 나만의 레이스.<br/>도시의 모든 도로를 무대로 만드세요.</p>
          <button className="sl-primary sl-hero-cta" onClick={()=>{setRaceChoice(undefined);open('garage');}}><Play size={19} fill="currentColor"/> PLAY <ArrowRight size={18}/></button>
        </div>
        <div className="sl-hero-id"><span>FEATURED VEHICLE</span><b translate="no">911 GT3 RS</b><small><i/> SHOWROOM / 01</small></div>
        <div className="sl-hero-index"><i/> <i/> <i/><span>01 / 10</span></div>
      </section>
      <nav className="sl-destinations" aria-label="게임 메뉴">{menus.slice(1).map(([name,Icon,dest],i)=><button key={name} onClick={()=>{setRaceChoice(undefined);open(dest);}}><span className="sl-tile-icon"><Icon size={21} strokeWidth={1.7}/></span><span><b translate="no">{name}</b><small>{['차량 선택 및 도색','10종의 스포츠카','차량 성능 업그레이드','기록과 보상에 도전','그래픽과 사운드'][i]}</small></span><ArrowDownRight size={14} className="sl-tile-arrow"/></button>)}</nav>
      <footer className="sl-footer"><span><i/> SINGLE PLAYER <span className="sl-footer-divider">/</span> OPEN WORLD</span><span><CircleHelp size={14}/> <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 주행 <span className="sl-footer-divider">·</span> 모바일 터치 지원</span></footer>
    </> : <>
      <div className="sl-section-head"><button className="sl-back" onClick={()=>open('home')}><ArrowLeft size={16}/> 메인 메뉴</button><div><span className="sl-eyebrow"><i/> DRIVER HUB</span><h1 translate="no">{page==='garage'?'GARAGE':page==='collection'?'CAR COLLECTION':page.toUpperCase()}</h1></div><nav aria-label="다른 메뉴">{menus.slice(1).map(([name,,dest])=><button key={dest} aria-current={page===dest?'page':undefined} onClick={()=>{setRaceChoice(undefined);open(dest);}}>{name}</button>)}</nav></div>
      {page==='garage' && <div className="sl-garage">
        <section className="sl-stage" aria-label="차량 미리보기"><Suspense fallback={<p className="sl-scene-msg">3D 차고 준비 중…</p>}><Showroom car={car} color={color} angle={angle} low={save.options.low}/></Suspense>
          <div className="sl-stage-label"><i/> LIVE SHOWROOM <span>{String(idx+1).padStart(2,'0')} / {cars.length}</span></div>
          <button className="sl-prev sl-icon" aria-label="이전 차량" onClick={()=>pick(idx-1)}><ChevronLeft/></button><button className="sl-next sl-icon" aria-label="다음 차량" onClick={()=>pick(idx+1)}><ChevronRight/></button>
          <div className="sl-rotate"><RotateCcw size={16}/><label>차량 회전 <input name="rotation" type="range" min="-180" max="180" value={angle} onChange={e=>setAngle(+e.target.value)}/></label><span>{angle}°</span></div>
        </section>
        <section className="sl-panel sl-spec"><span className="sl-eyebrow"><i/> {owned?'OWNED':'TEST DRIVE'} / {car.make}</span><h2 translate="no">{car.model}</h2><p className="sl-tier">{car.tier} <span>클래스</span></p>
          <Stats perf={perf}/><p className="sl-note">차량의 표시 수치는 게임 기준이에요.</p>
          <div className="sl-colors"><b>차체 색상</b><div>{paints.map(([name,hex])=><button key={name} className="sl-swatch" style={{backgroundColor:hex}} title={name} aria-label={name} aria-pressed={color===hex} onClick={()=>setSave(s=>({...s,colors:{...s.colors,[idx]:hex}}))}/>)}</div></div>
          <EnginePreview key={`${idx}-${save.options.audio}`} style={car.shape[6]} enabled={save.options.audio}/>
          {raceChoice && <p className="sl-note">{raceChoice.name} · 보유 차량으로 참가할 수 있어요.</p>}
          {!owned && <button className="sl-secondary" disabled={save.credit<car.cost} onClick={buy}><LockKeyhole size={15}/> {save.credit<car.cost?'크레딧 부족':'차량 구매'} <Credit value={car.cost}/></button>}
          <button className="sl-primary" disabled={!!raceChoice&&!owned} onClick={()=>setDrive({race:raceChoice})}><Play size={17} fill="currentColor"/> START DRIVE <ArrowRight size={16}/></button>
          <p className="sl-note">{!owned&&!raceChoice?'미보유 차량도 자유 주행으로 시승할 수 있어요.':raceChoice?.en??'자유 주행 · 코스 없이 나만의 속도로'}</p>
        </section>
      </div>}
      {page==='collection'&&<div className="sl-list" aria-label="스포츠카 컬렉션">{cars.map((c,i)=><button className="sl-list-row" key={c.name} onClick={()=>{pick(i);nav('garage');}}><span className="sl-row-num">{String(i+1).padStart(2,'0')}</span><CarFront size={25} style={{color:c.paint}}/><span><b translate="no">{c.name}</b><small>{c.tier} 클래스 · {c.speed} km/h</small></span><span className="sl-row-end">{save.owned.includes(i)?'보유 중':<Credit value={c.cost}/>}<ChevronRight size={17}/></span></button>)}</div>}
      {page==='tuning'&&<div className="sl-layout"><div className="sl-panel sl-spec"><span className="sl-eyebrow"><i/> SELECTED VEHICLE</span><h2>{car.model}</h2><Stats perf={perf}/><button className="sl-secondary" onClick={()=>open('garage')}>차량 선택 <ChevronRight size={17}/></button>{!owned&&<p className="sl-note">먼저 차량을 구입해 주세요.</p>}</div><section className="sl-list" aria-label="튜닝 부품">{upgrades.map(([name,info],i)=>{const l=mods[i]??0;return <div className="sl-list-row" key={name}><span className="sl-row-num">0{i+1}</span><span><b>{name}</b><small>{info} · {l} / 3단계</small></span><button className="sl-secondary sl-row-end" disabled={!owned||l===3||save.credit<(l+1)*650} onClick={()=>tune(i)}>{l===3?'최대 단계':<Credit value={(l+1)*650}/>}</button></div>;})}</section></div>}
      {page==='race'&&<div className="sl-list"><p className="sl-note">체크포인트 또는 목표를 달성하면 크레딧을 받아요. 보유 차량으로 참가할 수 있어요.</p>{races.map(r=><button key={r.id} className="sl-list-row" onClick={()=>{setRaceChoice(r);if(!owned)pick(save.owned[0]);nav('garage');}}><Flag size={22}/><span><b>{r.name}</b><small>{r.en} · {r.info}</small></span><span className="sl-row-end"><Credit value={r.prize}/><small>{save.records[r.id]??0}회 완주</small><ChevronRight size={17}/></span></button>)}</div>}
      {page==='settings'&&<section className="sl-list" aria-label="게임 설정">{([['night','시간대','도시 조명과 헤드라이트가 달라져요.','밤','낮'],['rain','날씨','비가 오면 노면 접지력이 낮아져요.','비','맑음'],['audio','사운드','엔진과 노면 소리를 재생해요.','켜짐','꺼짐'],['low','그래픽','간소화는 그림자와 화면 해상도를 낮춰요.','간소화','표준'],['shake','카메라 흔들림','가속, 충돌, 착지 때 화면이 살짝 움직여요.','켜짐','꺼짐']] as const).map(([key,name,detail,on,off])=><div className="sl-list-row" key={key}><span><b>{name}</b><small>{detail}</small></span><button className="sl-secondary sl-row-end" aria-label={`${name}: ${save.options[key]?on:off}`} aria-pressed={save.options[key]} onClick={()=>toggle(key)}>{save.options[key]?on:off}</button></div>)}<p className="sl-note">진행 상황과 설정은 이 브라우저에 저장돼요.</p></section>}
    </>}
    <p className="sl-live" role="status">{message}</p>
    </main>
  </div>;
}

function Stats({perf}:{perf:ReturnType<typeof specs>}){return <dl className="sl-stats">{([['최고 속도',`${perf.speed} km/h`,perf.speed/435],['가속력 0–100 km/h',`${perf.accel.toFixed(1)} s`,1-perf.accel/9],['핸들링',`${perf.steer}`,perf.steer/120],['브레이크',`${perf.brake}`,perf.brake/120]] as const).map(([name,v,p])=><div key={name}><dt>{name}</dt><dd>{v}</dd><span className="sl-meter" aria-hidden="true"><i style={{width:`${p*100}%`}}/></span></div>)}</dl>;}
