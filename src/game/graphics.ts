import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function graphics(canvas:HTMLCanvasElement, scene:T.Scene, camera:T.PerspectiveCamera, low:boolean, exposure=1.12){
  const renderer=new T.WebGLRenderer({canvas, antialias:!low&&matchMedia('(pointer:fine)').matches, powerPreference:low?'low-power':'high-performance'});
  const webgl=renderer.getContext(), debug=webgl.getExtension('WEBGL_debug_renderer_info');
  const software=debug&&/swiftshader|llvmpipe|software/i.test(webgl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  renderer.setPixelRatio(software?.69:Math.min(devicePixelRatio,low?1:1.4));
  renderer.shadowMap.enabled=!low&&!software;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;
  const room=new RoomEnvironment(), pmrem=new T.PMREMGenerator(renderer), env=pmrem.fromScene(room,.03, .1, 100,{size:128});
  scene.environment=env.texture;room.dispose();pmrem.dispose();
  function resize(){const w=Math.max(canvas.clientWidth,1),h=Math.max(canvas.clientHeight,1);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
  return {renderer,software,dispose(){ro.disconnect();env.dispose();renderer.dispose();}};
}
