import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Softbox reflections on the paint and polished hardware. Intensities are
// linear and intentionally extend above display white.
function studioMap() {
  const room = new T.Scene();
  room.background = new T.Color(0.115, 0.125, 0.15);
  for (const [x, y, z, w, h, power, colour] of [
    [-6, 8, 3, 7, 5, 10, 0xfff8f3],
    [5, 5, -5, 3, 10, 17, 0xe0edff],
    [-5, 1, -7, 2, 6, 6, 0xbaccff],
    [6, 2, 5, 1.2, 8, 8, 0xfff9ef],
    [-1, 6, -2, 6, 0.7, 7, 0xffffff],
    [-2, 1, 8, 4, 3, 2, 0xdce5ff],
    [-4, -4, 0, 5, 2, 0.55, 0x98b4ce],
  ]) {
    const color = new T.Color(colour).multiplyScalar(power);
    const plane = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color }));
    plane.position.set(x, y, z);
    plane.lookAt(0, 0, 0);
    room.add(plane);
  }
  return room;
}

function illuminate(scene: T.Scene, renderer: T.WebGLRenderer) {
  const room = studioMap();
  function generate() {
    const gen = new T.PMREMGenerator(renderer);
    scene.environment = gen.fromScene(room, 0.013, 0.1, 50).texture;
    gen.dispose();
  }
  generate();
  renderer.domElement.addEventListener("webglcontextrestored", generate);
  scene.environmentIntensity = 0.93;
  const key = new T.DirectionalLight(0xfff7ef, 1.78);
  key.position.set(-230, 440, 290);
  key.castShadow = true;
  key.target.position.set(0, 135, -40);
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -240, right: 240, bottom: -240, top: 240, near: 10, far: 950 });
  key.shadow.normalBias = 0.23;
  key.shadow.bias = -0.00008;
  key.shadow.radius = 3;
  scene.add(key, key.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
}
// Estimate short-range contact shadows from the camera depth buffer.
// Work in millimetres so small bevels keep their relief as the view changes.
const fragmentShader = `
 varying vec2 uv0;
 uniform sampler2D colour;
 uniform sampler2D depth;
 uniform vec2 px;
 uniform vec2 planes;
 uniform float focal;
 float z(vec2 uv){
 float d=texture2D(depth,uv).x;
 return planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
 }
 float occlusion(float d){
 float mm=d/focal;
 vec2 du=vec2(px.x,0.),dv=vec2(0.,px.y);
 float l=z(uv0-du)-d,r=d-z(uv0+du),b=z(uv0-dv)-d,t=d-z(uv0+dv);
 vec3 n=normalize(vec3(abs(l)<abs(r)?-l:-r,abs(b)<abs(t)?-b:-t,mm));
 float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 dir=vec2(cos(angle),sin(angle));
 float sum=0.;
 for(int i=0;i<24;i++){
 float q=(float(i)+.5)/24.;
 float radius=1.6+min(54.,10./mm)*q*q;
 vec2 delta=dir*radius;
 float dz=d-z(uv0+delta*px);
 vec3 v=vec3(delta*mm,dz);
 sum+=max(0.,dot(n,normalize(v))-.065)*max(0.,1.-length(v)/19.);
 dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 return clamp(1.-sum*.119,.18,1.);
 }
 void main(){
 vec4 raw=texture2D(colour,uv0);
 vec3 color=raw.rgb/max(.001,raw.a);
 float d=z(uv0);
 if(raw.a>.05 && d<planes.y*.99)color*=occlusion(d);
 color*=1.14;
 color=color*(1.+color*.19)/(1.+color);
 gl_FragColor=vec4(color,raw.a);
 #include <colorspace_fragment>
 gl_FragColor.rgb*=raw.a;
 }
`;

function renderTarget(renderer: T.WebGLRenderer) {
  return new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has("EXT_color_buffer_float") ? T.HalfFloatType : T.UnsignedByteType,
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1),
  });
}

export function studio(scene: T.Scene, renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  illuminate(scene, renderer);
  const target = renderTarget(renderer);
  const uniforms = {
    colour: { value: target.texture },
    depth: { value: target.depthTexture },
    px: { value: new T.Vector2() },
    planes: { value: new T.Vector2(camera.near, camera.far) },
    focal: { value: 0 },
  };
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      fragmentShader,
      depthWrite: false,
      depthTest: false,
      vertexShader: "varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}",
    }),
  );
  return () => {
    const { width: w, height: h } = renderer.domElement;
    target.setSize(w, h);
    uniforms.px.value.set(1 / w, 1 / h);
    uniforms.focal.value = 0.5 * h * camera.projectionMatrix.elements[5];
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
}
