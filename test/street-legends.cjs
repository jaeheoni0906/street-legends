// Preview smoke test: run with the installed Playwright and PLAYWRIGHT_BROWSERS_PATH.
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || '/usr/local/lib/node_modules/playwright');
const url=process.env.PREVIEW_URL||'http://localhost:5173';

async function run(){
  const browser=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const errors=[];
  function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.setDefaultTimeout(12000);}
  async function drive(page){await page.getByRole('button',{name:'START DRIVE'}).click();await page.locator('.sl-drive canvas').waitFor();await page.waitForFunction(()=>document.querySelector('.sl-tach-head span')?.textContent==='900');}
  try{
    const pc=await browser.newPage({viewport:{width:1029,height:740}});watch(pc);
    await pc.addInitScript(()=>{
      const real=window.AudioContext;
      window.AudioContext=class extends real{
        constructor(){super();window.testSound={context:this,tap:null};}
        createDynamicsCompressor(){const compressor=super.createDynamicsCompressor(),tap=this.createAnalyser(),connect=compressor.connect.bind(compressor);tap.fftSize=4096;connect(tap);window.testSound.tap=tap;return compressor;}
      };
    });
    await pc.goto(url);
    const checks=await pc.evaluate(async()=>{
      const {controls,sim,step}=await import('/src/game/physics.ts');
      const {cars,specs,races}=await import('/src/game/catalog.ts');
      const {collision,surface,checkpoints}=await import('/src/game/world.ts');
      const run=(s,input,car,t)=>{for(let i=0;i<t*120;i++)step(s,input,car,1/120,false);return s;};
      const fast=run(sim('speed'),{...controls(),gas:true},specs(cars[9]),3);
      const slow=run(sim('speed'),{...controls(),gas:true},specs(cars[6]),3);
      const brakeBefore=slow.speed;
      run(slow,{...controls(),brake:true},specs(cars[6]),.4);
      const wall=run({...sim(),x:262,z:50,yaw:-Math.PI/2,vx:24},{...controls()},specs(cars[0]),.45);
      const jump={...sim(),x:-53,z:96,vz:-19};let air=false,land=false;
      for(let i=0;i<360;i++){step(jump,{...controls(),gas:true},specs(cars[0]),1/120,false);air||=jump.air;land||=jump.land>.1;}
      const drift=run({...sim(),x:-67,z:113,vz:-17},{...controls(),gas:true,left:true,hand:true},specs(cars[0]),1.25);
      return {differentCars:fast.speed>brakeBefore,brake:slow.speed<brakeBefore,wall:wall.x<263&&!collision(wall.x,wall.z),roads:!surface(159,78)&&Object.values(checkpoints).flat().every(([x,z])=>surface(x,z)),jump:air&&land,drift:drift.drift>0,fiveRaces:races.length===5};
    });
    assert.deepEqual(checks,{differentCars:true,brake:true,wall:true,roads:true,jump:true,drift:true,fiveRaces:true});
    console.log('physics: acceleration, braking, collisions, road surfaces, jump/landing and drift passed');
    await pc.getByRole('button',{name:'PLAY',exact:true}).click();await pc.locator('canvas').waitFor();
    const visited=new Set();for(let i=0;i<10;i++){visited.add(await pc.locator('.sl-spec h2').textContent());await pc.getByRole('button',{name:'다음 차량'}).click();}assert.equal(visited.size,10);
    await pc.getByRole('slider',{name:'차량 회전'}).focus();await pc.keyboard.press('End');assert.equal(await pc.getByRole('slider').inputValue(),'180');
    await pc.getByRole('button',{name:'다음 차량'}).click();await pc.getByRole('button',{name:'레드',exact:true}).click();assert.equal(await pc.getByRole('button',{name:'레드',exact:true}).getAttribute('aria-pressed'),'true');
    if(process.env.SHOT_DIR)await pc.screenshot({path:`${process.env.SHOT_DIR}/street-aventador-detail.png`});
    await pc.getByRole('button',{name:'배기음 듣기'}).click();
    await pc.waitForFunction(()=>{const a=window.testSound?.tap;if(!a)return false;const v=new Float32Array(a.fftSize);a.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)>.007;});
    await pc.getByRole('button',{name:'배기음 정지'}).click();await pc.waitForFunction(()=>window.testSound.context.state==='closed');
    const profiles=await pc.evaluate(async()=>{const {engineVoices,harmonics}=await import('/src/game/audio.ts');return new Set(engineVoices.map(v=>Array.from(harmonics(v,0,true).real.slice(1,17)).map(x=>x.toFixed(4)).join(','))).size;});assert(profiles>=7,'distinct firing layouts should have distinct spectra');
    console.log('garage: preview generated measurable audio; stop closed playback; engine layouts differ');
    await drive(pc);assert.match(await pc.locator('.sl-drive-name b').textContent(),/Aventador/);
    await pc.keyboard.down('w');await pc.waitForFunction(()=>Number(document.querySelector('.sl-speed').textContent)>25);await pc.keyboard.down('Shift');await pc.waitForFunction(()=>!document.querySelector('.sl-dash-foot').textContent.includes('100%'));await pc.keyboard.up('Shift');await pc.keyboard.up('w');
    assert.equal(await pc.evaluate(()=>window.testSound.context.state),'running');
    for(const view of ['근접 추적','운전석','전방','추적']){await pc.keyboard.press('c');assert.equal((await pc.locator('.sl-camera-label').textContent()).trim(),view);}
    await pc.keyboard.press('r');await pc.waitForFunction(()=>Number(document.querySelector('.sl-speed').textContent)===0);await pc.keyboard.down('s');await pc.waitForFunction(()=>document.querySelector('.sl-gear').textContent==='R');await pc.keyboard.up('s');
    await pc.keyboard.press('Escape');await pc.getByRole('button',{name:'차고로 돌아가기'}).click();
    console.log('desktop: car selection, camera and driving passed');
    await pc.getByRole('button',{name:'이전 차량'}).click();await pc.getByRole('button',{name:'TUNING',exact:true}).click();await pc.getByRole('button',{name:'650 CR'}).first().click();assert.match(await pc.locator('.sl-stats').textContent(),/310 km\/h/);
    await pc.getByRole('button',{name:'RACE',exact:true}).click();await pc.getByRole('button',{name:/최고 속도 도전/}).click();await drive(pc);console.log('desktop: tune applied; started speed trial');
    await pc.keyboard.down('w');await pc.waitForFunction(()=>Number(document.querySelector('.sl-speed').textContent)>95);await pc.keyboard.down('Shift');
    await pc.getByRole('heading',{name:'레이스 완료'}).waitFor({timeout:30000});await pc.keyboard.up('Shift');await pc.keyboard.up('w');await pc.getByRole('button',{name:'차고로 돌아가기'}).click();
    await pc.waitForFunction(()=>JSON.parse(localStorage.getItem('street-legends-v1')).credit===4050);await pc.reload();
    assert.match(await pc.locator('.sl-credit').textContent(),/4,050/);assert.match(await pc.locator('.sl-stats').textContent(),/310 km\/h/);
    await pc.getByRole('button',{name:'다음 차량'}).click();assert.equal(await pc.getByRole('button',{name:'레드',exact:true}).getAttribute('aria-pressed'),'true');
    await pc.getByRole('button',{name:'이전 차량'}).click();await drive(pc);
    if(process.env.SHOT_DIR)await pc.screenshot({path:`${process.env.SHOT_DIR}/street-drive-pc.png`});
    await pc.keyboard.press('Escape');await pc.getByRole('button',{name:'차고로 돌아가기'}).click();
    await pc.getByRole('button',{name:'CAR COLLECTION',exact:true}).click();await pc.getByRole('button',{name:/BMW M4/}).click();await pc.getByRole('button',{name:/차량 구매/}).click();
    await pc.waitForFunction(()=>JSON.parse(localStorage.getItem('street-legends-v1')).owned.includes(6));
    await pc.getByRole('button',{name:'SETTINGS',exact:true}).click();await pc.getByRole('button',{name:'시간대: 낮'}).click();await pc.getByRole('button',{name:'날씨: 맑음'}).click();
    await pc.getByRole('button',{name:'GARAGE',exact:true}).click();await drive(pc);
    if(process.env.SHOT_DIR)await pc.screenshot({path:`${process.env.SHOT_DIR}/street-drive-rain.png`});
    await pc.close();console.log('desktop: 10-car carousel, orbit, paint, 4 cameras, boost, reset, reverse, tuning, race payout, reload, purchase and rainy night passed');

    const mobile=await browser.newPage({...devices['Pixel 7'],deviceScaleFactor:1});watch(mobile);
    await mobile.goto(url);await mobile.getByRole('button',{name:'PLAY',exact:true}).tap();await mobile.getByRole('button',{name:'이전 차량'}).tap();await drive(mobile);
    assert.match(await mobile.locator('.sl-drive-name b').textContent(),/Chiron/);
    const accel=await mobile.getByRole('button',{name:'가속',exact:true}).boundingBox();const cdp=await mobile.context().newCDPSession(mobile);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:accel.x+accel.width/2,y:accel.y+accel.height/2}]});
    await mobile.waitForFunction(()=>Number(document.querySelector('.sl-speed').textContent)>18);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const before=Number(await mobile.locator('.sl-speed').textContent());await mobile.waitForTimeout(1300);assert(Number(await mobile.locator('.sl-speed').textContent())<=before+4,'touch release must stop accelerating');
    await mobile.getByRole('button',{name:'카메라 변경'}).tap();assert.match(await mobile.locator('.sl-camera-label').textContent(),/근접 추적/);
    if(process.env.SHOT_DIR)await mobile.screenshot({path:`${process.env.SHOT_DIR}/street-drive-mobile.png`});
    console.log('mobile: selectable vehicle, continuous touch hold and release, camera passed');
    assert.deepEqual(errors,[]);
  } finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
