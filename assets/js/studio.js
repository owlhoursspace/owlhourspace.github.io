import * as T from '../vendor/three/three.module.min.js';

const materials = new Map();
const boxGeometry = new T.BoxGeometry();
function finish(color) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.8 }));
  return materials.get(color);
}
function mesh(parent, geometry, color, x, y, z) {
  const part = new T.Mesh(geometry, typeof color === 'string' ? finish(color) : color);
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}
function box(parent, x, y, z, w, h, d, color) {
  const part = mesh(parent, boxGeometry, color, x, y, z);
  part.scale.set(w, h, d);
  return part;
}
// Round the footprint in plan, then roll the upper and lower lips separately.
function woodPanel(parent, x, y, z, width, height, depth, radius, lip, material) {
  const hw = width / 2 - lip, hd = depth / 2 - lip;
  const shape = new T.Shape();
  shape.moveTo(-hw + radius, -hd);
  shape.lineTo(hw - radius, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + radius);
  shape.lineTo(hw, hd - radius);
  shape.quadraticCurveTo(hw, hd, hw - radius, hd);
  shape.lineTo(-hw + radius, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - radius);
  shape.lineTo(-hw, -hd + radius);
  shape.quadraticCurveTo(-hw, -hd, -hw + radius, -hd);
  const geometry = new T.ExtrudeGeometry(shape, {
    depth:height-2*lip, bevelSize:lip, bevelThickness:lip,
    bevelSegments:5, curveSegments:8
  });
  geometry.rotateX(-Math.PI/2);
  geometry.center();
  return mesh(parent, geometry, material, x, y, z);
}

function dowel(parent, start, end, topRadius, footRadius, material) {
  const axis = end.clone().sub(start);
  const middle = start.clone().lerp(end, .5);
  const leg = round(parent,middle.x,middle.y,middle.z,topRadius,footRadius,axis.length(),material);
  leg.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  return leg;
}

function round(parent, x, y, z, top, bottom, height, color, sides = 24) {
  return mesh(parent, new T.CylinderGeometry(top, bottom, height, sides), color, x, y, z);
}
function group(parent, name, x, y, z) {
  const asset = new T.Group();
  asset.name = name;
  asset.position.set(x, y, z);
  parent.add(asset);
  return asset;
}
const oak = '#bd8151', walnut = '#805034', wall = '#365860', brass = '#cb954d';
function room(parent) {
  const shell = group(parent, 'Room shell', 0, 0, 0);
  box(shell, 0, -.17, 0, 8.2, .32, 4.8, walnut);
  for (let i = 0; i < 15; i++) {
    box(shell, 0, -.015, -2.24 + i * .32, 8.17, .06, .313, ['#d5a578','#deb186','#d9a97d'][i % 3]);
  }
  const height = 4.55;
  box(shell, -4, height/2, 0, .16, height, 4.72, wall);
  // Both walls start at floor level and share the same top elevation.
  box(shell, 0, .91, -2.27, 8, 1.82, .18, wall);
  box(shell, 0, 4.39, -2.27, 8, .32, .18, wall);
  for (const x of [-3.78, 3.78]) box(shell, x, 3.025, -2.27, .44, 2.41, .18, wall);
  return shell;
}
function nightWindow(parent) {
  const win = group(parent, 'Window and miniature town', 0, 1.82, -2.27);
  const sky = new T.MeshBasicMaterial({ color: '#26395e' });
  box(win, 0, 1.20, -.13, 7.16, 2.43, .06, sky);
  const glow = new T.MeshBasicMaterial({color:'#ffe5a4'});
  const moon = mesh(win, new T.SphereGeometry(.21, 28, 20), glow, 1.22, 1.93, -.08);
  moon.scale.z = .24;
  for (let i = 0; i < 26; i++) {
    const x = 6.7 * ((i * .618034) % 1) - 3.35;
    const y = 1.12 + ((i * .38197) % 1) * 1.12;
    box(win, x, y, -.071, .016, .022, .008, glow);
  }
  for (let i = 0; i < 13; i++) {
    const x = -3.28 + i * .54, h = .38 + .31 * (1 + Math.sin(i * 2.12));
    const house = group(win, 'Townhouse', x, 0, -.016);
    box(house, 0, h/2, 0, .49, h, .09, i%2 ? '#455370' : '#384960');
    const roof = mesh(house, new T.ConeGeometry(.38, .25, 4), '#303e57', 0, h+.125, 0);
    roof.rotation.y = Math.PI/4;
    roof.scale.z = .30;
    for (const dx of [-.12,.12]) box(house, dx, h-.14, .05, .068, .108, .012, glow);
  }
  for (const y of [0,2.41]) box(win, 0,y,.10,7.28,.11,.19,walnut);
  for (const x of [-3.58,-1.78,0,1.78,3.58]) box(win,x,1.205,.10,.075,2.41,.15,walnut);
}
function desk(parent) {
  const asset = group(parent, 'Writing desk', .10, .02, -.93);
  for (const x of [-1,1]) for (const z of [-1,1]) {
    dowel(asset,new T.Vector3(x*2.84,0,z*.57),new T.Vector3(x*2.72,1.36,z*.52),.092,.073,walnut);
  }
  woodPanel(asset,0,1.30,0,5.72,.17,1.24,.10,.032,walnut);
  woodPanel(asset,0,1.405,0,6.09,.19,1.52,.20,.055,oak);
  return group(asset,'Desk surface',0,1.50,0);
}

// Map a sphere onto a gently squared cushion. Bend the back around the sitter.
function cushion(parent, y, z, width, height, depth, wrap, material) {
  const geometry = new T.SphereGeometry(1,64,40);
  const pos = geometry.attributes.position, normals = geometry.attributes.normal;
  const power = (v, e) => Math.sign(v)*Math.pow(Math.abs(v),e);
  for(let i=0;i<pos.count;i++) {
    const x=power(pos.getX(i),.57), v=power(pos.getY(i),.57), w=power(pos.getZ(i),.57);
    const halfW=width/2, halfH=height/2, halfD=depth/2;
    pos.setXYZ(i,x*halfW,v*halfH,w*halfD-wrap*x*x);
    // Gradient of the superellipsoid, transformed by the curved back.
    const nZ=power(w,2/.57-1)/halfD;
    const normal=new T.Vector3(power(x,2/.57-1)/halfW+2*wrap*x*nZ/halfW,
      power(v,2/.57-1)/halfH,nZ).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return mesh(parent,geometry,material,0,y,z);
}
function chair(parent) {
  const a=group(parent,'Upholstered mustard chair',-.65,.026,.92);
  for(const x of [-1,1]) for(const z of [-1,1]) {
    dowel(a,new T.Vector3(x*.46,0,z*.41),new T.Vector3(x*.35,.78,z*.30),.062,.042,walnut);
  }
  woodPanel(a,0,.76,0,1.02,.11,.94,.19,.03,walnut);
  for(const x of [-.36,.36]) {
    dowel(a,new T.Vector3(x,.79,.30),new T.Vector3(x,1.39,.39),.041,.054,walnut);
  }
  const fabric=new T.MeshPhysicalMaterial({color:'#e1a33c',roughness:.88,
    sheen:.65,sheenColor:'#f9ce83',sheenRoughness:.85});
  cushion(a,.895,-.015,1.09,.24,1.00,0,fabric);
  cushion(a,1.40,.42,1.14,.55,.205,.19,fabric).rotation.x=.10;
}
function computer(surface) {
  const a=group(surface,'Computer',-.67,0,-.12);
  box(a,0,.035,0,.65,.07,.38,'#47484b');
  box(a,0,.22,0,.095,.37,.09,'#393e40');
  box(a,0,.80,0,1.68,.96,.10,'#333b41');
  box(a,0,.80,.058,1.58,.86,.014,'#31465a');
  box(a,-.20,.80,.074,1.05,.66,.014,'#627585');
  // A tiny blockout scene on the editor screen.
  box(a,-.20,.63,.087,.82,.07,.012,'#c4966c');
  box(a,-.42,.74,.087,.22,.19,.012,'#ddaf59');
  box(a,.08,.80,.087,.09,.29,.012,'#82ad8b');
  for(let i=0;i<7;i++) box(a,.56,.52+i*.09,.08,.23-(i%3)*.035,.022,.012,'#9cabac');
  const k=group(surface,'Keyboard',-.66,.03,.42);
  box(k,0,0,0,1.15,.055,.31,'#41454a');
  for(let row=0;row<3;row++) for(let col=0;col<12;col++) box(k,-.5+col*.09,.034,-.09+row*.085,.065,.018,.055,'#758086');
  const mouse=mesh(surface,new T.SphereGeometry(.115,16,10),'#4d5354',.19,.045,.42);
  mouse.scale.set(.67,.43,1);
}
function plant(parent,x,y,z,scale) {
  const p=group(parent,'Potted plant',x,y,z); p.scale.setScalar(scale);
  round(p,0,.16,0,.24,.18,.32,'#bb7853');
  round(p,0,.32,0,.205,.205,.018,'#544237');
  for(let i=0;i<8;i++) {
    const angle=i*2.40, reach=.14+(i%2)*.06;
    const leaf=mesh(p,new T.SphereGeometry(1,7,5),i%2?'#63895c':'#486f53',Math.cos(angle)*reach,.55+(i%3)*.045,Math.sin(angle)*reach);
    leaf.scale.set(.10,.28,.115);
    leaf.rotation.z=-.68*Math.cos(angle); leaf.rotation.x=.68*Math.sin(angle);
  }
}
function book(parent,x,y,z,w,h,d,color) {
  const b=group(parent,'Book',x,y,z);
  box(b,0,h/2,0,w-.018,h*.78,d-.018,'#e7d4af');
  for(const cy of [h*.065,h*.935]) box(b,0,cy,0,w,h*.13,d,color);
  box(b,-w/2+.012,h/2,0,.024,h,d,color);
  return b;
}
function shelves(parent) {
  const a=group(parent,'Wall shelves',-3.63,0,-.12);
  for(const y of [2.25,3.31]) box(a,0,y,0,.62,.10,2.75,oak);
  plant(a,0,3.36,-.70,.85);
  for(let i=0;i<3;i++) book(a,0,3.36+i*.105,.52,.41,.105,.65,['#ad774e','#71827b','#a55f49'][i]);
  for(let i=0;i<5;i++) box(a,.02,2.55,-.78+i*.15,.37,.48+(i%2)*.08,.13,['#92704f','#788d84','#a7654c'][i%3]);
  round(a,0,2.44,.74,.14,.14,.28,'#e6b874');
}
function lamp(surface) {
  const a=group(surface,'Desk lamp',1.25,0,-.24);
  const enamel=new T.MeshStandardMaterial({color:'#39504d',metalness:.32,roughness:.38});
  const base=mesh(a,new T.SphereGeometry(1,32,16),enamel,0,.052,0);
  base.scale.set(.25,.065,.23);
  dowel(a,new T.Vector3(0,.07,0),new T.Vector3(.09,.80,0),.035,.043,brass);
  dowel(a,new T.Vector3(.09,.80,0),new T.Vector3(-.31,1.08,.08),.033,.033,brass);
  mesh(a,new T.SphereGeometry(.065,20,12),enamel,.09,.80,0);
  const head=group(a,'Bell shade',-.31,1.08,.08);
  head.rotation.z=-.35;
  const profile=[[.035,.035],[.075,.015],[.115,-.04],[.16,-.11],[.21,-.17],[.245,-.20],[.248,-.218]];
  const shade=mesh(head,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)).reverse(),48),
    enamel,0,0,0);
  shade.material.side=T.DoubleSide;
  const diffuser=new T.MeshBasicMaterial({color:'#ffdf9d'});
  round(head,0,-.21,0,.237,.237,.012,diffuser,48);
  const light=new T.SpotLight('#ffd09a',6.8,4,1.02,1,1.5);
  light.position.set(-.39,.89,.08);
  light.target.position.set(-.59,0,.30);
  a.add(light,light.target);
  const bounce=new T.PointLight('#ffce98',.75,2.3,2);
  bounce.position.set(-.40,.56,.12);
  a.add(bounce);
}
function buildStudio(scene) {
  const studio=group(scene,'OwlHours night studio',0,0,0);
  room(studio); nightWindow(studio); shelves(studio);
  box(studio,-.55,.018,.89,2.75,.024,1.88,'#b99c7c');
  box(studio,-.55,.034,.89,2.58,.014,1.71,'#ddc5a4');
  chair(studio);
  const surface=desk(studio);
  computer(surface); lamp(surface); plant(surface,2.61,0,-.17,1.15);
  book(surface,1.78,0,.37,.52,.065,.37,'#69796c').rotation.y=-.13;
  const mug=group(surface,'Ceramic mug',.60,0,.15);
  round(mug,0,.115,0,.112,.097,.23,'#ca8060');
  round(mug,0,.232,0,.092,.092,.005,'#523627');
  const handle=mesh(mug,new T.TorusGeometry(.072,.022,8,20),'#ca8060',.12,.12,0);
  handle.scale.x=.74;
}
function mount(container) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;
  // Only the camera moves, so the lamp and furniture shadows can be reused.
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  const scene=new T.Scene();
  scene.add(new T.HemisphereLight('#ffefd5','#b4a398',2.15));
  const key=new T.DirectionalLight('#fff0d8',2.35);
  key.position.set(2,9,6); key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:24});
  key.shadow.mapSize.set(2048,2048); key.shadow.normalBias=.015;
  scene.add(key);
  buildStudio(scene);
  const camera=new T.PerspectiveCamera(38,1,.08,60);
  const target=new T.Vector3(-.30,1.65,-.30);
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const hero=container.closest('.hero-full');
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-hidden','true');
  const stage=container.querySelector('.studio-stage');
  stage.append(canvas);

  let baseAngle=.51, angle=baseAngle, desiredAngle=angle;
  const initialPitch=T.MathUtils.degToRad(20);
  let pitch=initialPitch, desiredPitch=pitch;
  let gesture=null;
  let frame=0, previousTime=0, available=true;
  function draw() {
    const distance=5.55;
    camera.position.setFromSphericalCoords(distance, Math.PI/2-pitch, angle).add(target);
    camera.lookAt(target);
    renderer.render(scene,camera);
  }
  function animate(time) {
    frame=0;
    const elapsed=previousTime ? Math.min(time-previousTime,64) : 16;
    previousTime=time;
    const blend=1-Math.exp(-elapsed/95);
    angle=T.MathUtils.lerp(angle,desiredAngle,blend);
    pitch=T.MathUtils.lerp(pitch,desiredPitch,blend);
    if (Math.abs(desiredPitch-pitch)<.001) pitch=desiredPitch;
    if (Math.abs(desiredAngle-angle)<.001) angle=desiredAngle;
    draw();
    if (angle!==desiredAngle || pitch!==desiredPitch) frame=requestAnimationFrame(animate);
    else previousTime=0;
  }
  function updateView() {
    if (!available) return;
    const bounds=hero.getBoundingClientRect();
    const progress=T.MathUtils.clamp(-bounds.top/bounds.height,0,1);
    desiredAngle=baseAngle+(motion.matches ? 0 : progress*.22);
    const offscreen=bounds.bottom<=0 || bounds.top>=innerHeight;
    if (offscreen || motion.matches) {
      cancelAnimationFrame(frame);
      frame=previousTime=0;
      angle=desiredAngle;
      pitch=desiredPitch;
      if (!offscreen) draw();
    } else if (!frame && (angle!==desiredAngle || pitch!==desiredPitch)) {
      frame=requestAnimationFrame(animate);
    }
  }
  function resize() {
    const w=stage.clientWidth,h=stage.clientHeight;
    if (!available || !w || !h) return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    // Leave the writing desk visible beside the overlaid studio introduction.
    camera.filmOffset=w>760 ? -5 : 0;
    camera.fov=w>760 ? 38 : 49;
    camera.updateProjectionMatrix();
    draw();
    updateView();
  }
  resize();
  container.classList.add('ready');
  function tiltFrom(start, dy) {
    return T.MathUtils.clamp(start+dy/canvas.clientHeight*1.5,
      T.MathUtils.degToRad(12),T.MathUtils.degToRad(38));
  }
  // Leave a single vertical swipe to the browser, including native momentum.
  let touch=null;
  canvas.addEventListener('touchstart',event=>{
    if (!available) return;
    const fingers=event.targetTouches;
    if (fingers.length===1) {
      touch={mode:'pending',x:fingers[0].clientX,y:fingers[0].clientY,angle:baseAngle};
    } else if (fingers.length===2 && event.cancelable) {
      event.preventDefault();
      touch={mode:'tilt',y:(fingers[0].clientY+fingers[1].clientY)/2,pitch:desiredPitch};
    } else {
      touch=null;
    }
  },{passive:false});
  canvas.addEventListener('touchmove',event=>{
    if (!available || !touch || !event.cancelable) return;
    const fingers=event.targetTouches;
    if (touch.mode==='tilt' && fingers.length===2) {
      event.preventDefault();
      desiredPitch=tiltFrom(touch.pitch,(fingers[0].clientY+fingers[1].clientY)/2-touch.y);
    } else if (fingers.length===1 && touch.mode!=='tilt') {
      const dx=fingers[0].clientX-touch.x, dy=fingers[0].clientY-touch.y;
      if (touch.mode==='pending') {
        if (Math.max(Math.abs(dx),Math.abs(dy))<5) return;
        if (Math.abs(dy)>Math.abs(dx)) { touch=null; return; }
        touch.mode='rotate';
      }
      event.preventDefault();
      baseAngle=touch.angle-dx/canvas.clientWidth*Math.PI;
    } else return;
    updateView();
  },{passive:false});
  for (const type of ['touchend','touchcancel']) {
    canvas.addEventListener(type,()=>{touch=null;},{passive:true});
  }
  canvas.addEventListener('pointerdown',event=>{
    if (event.pointerType==="touch" || !available || !event.isPrimary || event.button!==0 || gesture) return;
    gesture={id:event.pointerId, x:event.clientX, y:event.clientY, start:baseAngle, pitch:desiredPitch, dragging:false};
    canvas.setPointerCapture(event.pointerId);
  });
  function endGesture(event) {
    if (gesture?.id!==event.pointerId) return;
    gesture=null;
    canvas.classList.remove('dragging');
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  }
  canvas.addEventListener('pointermove',event=>{
    if (gesture?.id!==event.pointerId) return;
    const dx=event.clientX-gesture.x, dy=event.clientY-gesture.y;
    if (!gesture.dragging) {
      if (Math.max(Math.abs(dx),Math.abs(dy))<5) return;
      gesture.dragging=true;
      canvas.classList.add('dragging');
    }
    baseAngle=gesture.start-dx/canvas.clientWidth*Math.PI;
    desiredPitch=tiltFrom(gesture.pitch,dy);
    updateView();
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type,endGesture);
  }
  window.addEventListener('scroll',updateView,{passive:true});
  motion.addEventListener('change',updateView);
  new ResizeObserver(resize).observe(stage);
  canvas.addEventListener('webglcontextlost',()=>{
    available=false;
    cancelAnimationFrame(frame);
    container.classList.remove('ready');
  });
}
try { mount(document.querySelector('.studio-preview')); }
catch (error) { console.warn('Studio preview unavailable',error); }
