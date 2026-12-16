// Names identify the inspiration. All ratings and numbers are fictional game balance.
// Shape: half-width, half-length, roof height, bonnet height, roof offset, wing, lamp style, cab length.
export type Shape = [number, number, number, number, number, number, number, number];
export type Car = { name: string; make: string; model: string; tier: string; speed: number; accel: number; steer: number; brake: number; paint: string; cost: number; sound: number; shape: Shape };
export const cars: Car[] = [
  { name:'Porsche 911 GT3 RS', make:'Porsche', model:'911 GT3 RS', tier:'S', speed:298, accel:3.2, steer:97, brake:96, paint:'#e3e9ed', cost:0, sound:6, shape:[.99,2.32,1.31,.68,-.1,2,0,1.18] },
  { name:'Lamborghini Aventador', make:'Lamborghini', model:'Aventador', tier:'S+', speed:348, accel:2.9, steer:86, brake:90, paint:'#f4bf24', cost:6500, sound:12, shape:[1.07,2.45,1.12,.49,.02,0,1,1.11] },
  { name:'Ferrari 488 GTB', make:'Ferrari', model:'488 GTB', tier:'S', speed:325, accel:3.0, steer:93, brake:91, paint:'#e3383f', cost:5600, sound:8, shape:[1.02,2.3,1.18,.55,-.17,0,2,1.04] },
  { name:'McLaren 720S', make:'McLaren', model:'720S', tier:'S+', speed:341, accel:2.8, steer:98, brake:95, paint:'#fb7e35', cost:7500, sound:8, shape:[1.06,2.28,1.19,.52,-.29,1,3,1.15] },
  { name:'Nissan GT-R R35', make:'Nissan', model:'GT-R R35', tier:'A', speed:307, accel:3.4, steer:82, brake:85, paint:'#718694', cost:2900, sound:6, shape:[1.01,2.43,1.37,.79,.03,1,4,1.16] },
  { name:'Chevrolet Corvette C8', make:'Chevrolet', model:'Corvette C8', tier:'A', speed:312, accel:3.3, steer:88, brake:87, paint:'#1660e6', cost:3400, sound:8, shape:[1.01,2.33,1.21,.58,-.26,1,5,.97] },
  { name:'BMW M4', make:'BMW', model:'M4', tier:'A', speed:286, accel:3.9, steer:83, brake:83, paint:'#9da74a', cost:2400, sound:6, shape:[.94,2.42,1.42,.80,.10,0,6,1.23] },
  { name:'Mercedes-AMG GT', make:'Mercedes-AMG', model:'GT', tier:'A+', speed:316, accel:3.6, steer:85, brake:89, paint:'#b2bac6', cost:4300, sound:8, shape:[1.01,2.37,1.26,.69,.37,0,7,1.0] },
  { name:'Audi R8', make:'Audi', model:'R8', tier:'A+', speed:320, accel:3.2, steer:90, brake:88, paint:'#613fa8', cost:4700, sound:10, shape:[1.01,2.23,1.24,.64,-.14,0,8,1.1] },
  { name:'Bugatti Chiron', make:'Bugatti', model:'Chiron', tier:'X', speed:408, accel:2.5, steer:79, brake:99, paint:'#146de3', cost:12000, sound:16, shape:[1.10,2.42,1.22,.69,-.15,1,9,1.13] },
];
export const paints = [ ['레드','#e63540'], ['블랙','#181b21'], ['화이트','#e3e9ed'], ['블루','#2266f0'], ['실버','#9ca9b7'], ['옐로우','#f4bf24'], ['네온 그린','#8cfa38'] ] as const;
export const upgrades = [ ['엔진','최고 속도와 가속력 향상'], ['터보','가속과 부스트 향상'], ['브레이크','제동 거리 단축'], ['타이어','접지력과 회전 반응 향상'], ['서스펜션','빠른 조향과 착지 안정성 향상'] ] as const;
export const races = [
  { id:'sprint', name:'스프린트 레이스', en:'COASTLINE SPRINT', info:'해안의 체크포인트 4개를 통과하세요.', prize:1400, time:95, target:4 },
  { id:'circuit', name:'서킷 레이스', en:'DOWNTOWN CIRCUIT', info:'도심 블록을 두 바퀴 도세요. 출발선을 포함해 체크포인트 9개예요.', prize:2600, time:210, target:9 },
  { id:'time', name:'타임어택', en:'TUNNEL RUN', info:'제한 시간 안에 터널 너머 결승점에 도달하세요.', prize:1850, time:58, target:4 },
  { id:'speed', name:'최고 속도 도전', en:'VELOCITY TRIAL', info:'60초 안에 시속 190 km에 도달하세요.', prize:1100, time:60, target:190 },
  { id:'drift', name:'드리프트 점수 도전', en:'SLIP ANGLE', info:'핸드브레이크와 조향을 사용해 500점을 모으세요.', prize:1650, time:90, target:500 },
] as const;
export type Race = (typeof races)[number];
export type Options = { night: boolean; rain: boolean; audio: boolean; low: boolean; shake: boolean };
export type Save = { credit: number; selected: number; owned: number[]; colors: Record<number,string>; mods: Record<number,number[]>; options: Options; records: Record<string,number> };
const fresh: Save = { credit:3600, selected:0, owned:[0], colors:{}, mods:{}, options:{ night:false, rain:false, audio:true, low:false, shake:true }, records:{} };
export function loadSave(): Save { try { const s = JSON.parse(localStorage.getItem('street-legends-v1') || 'null'); return s ? {...fresh, ...s, options:{...fresh.options,...s.options}} : fresh; } catch { return fresh; } }
export function specs(car: Car, m: number[] = []) {
  const [engine=0, turbo=0, brake=0, tire=0, suspension=0] = m;
  return { speed:car.speed + 12*engine + 5*turbo, accel:Math.max(1.5,car.accel-.14*engine-.17*turbo), steer:car.steer+tire*4+suspension*3, brake:car.brake+brake*7, tire, suspension, turbo };
}
