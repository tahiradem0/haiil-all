/* HAIIL SMART DOOR — REALISTIC GYM GLASS DOOR 3D ENGINE */
let isAnimating=false,currentState='idle';
const statusDot=document.getElementById('statusDot'),statusText=document.getElementById('statusText'),logContainer=document.getElementById('logContainer');
const memberNames=['Abebe Tadesse','Sara Mohammed','Dawit Bekele','Hana Girma','Yonas Hailu'];
function getTime(){return new Date().toTimeString().split(' ')[0]}
function addLog(t,m){const e=document.createElement('div');e.className=`log-entry log-${t}`;e.innerHTML=`<span class="log-time">${getTime()}</span><span class="log-badge ${t}">${t.toUpperCase()}</span><span class="log-msg">${m}</span>`;logContainer.insertBefore(e,logContainer.firstChild);while(logContainer.children.length>20)logContainer.removeChild(logContainer.lastChild)}
function setStatus(s,t){statusDot.className=`status-dot ${s}`;statusText.textContent=t}
function setBtns(d){document.querySelectorAll('.ctrl-btn').forEach(b=>b.disabled=d)}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
function playTone(f,d,t){try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.type=t;o.frequency.setValueAtTime(f,c.currentTime);g.gain.setValueAtTime(0.08,c.currentTime);g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+d);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+d)}catch(e){}}

const container=document.getElementById('webgl-container');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xE8ECF1);
scene.fog=new THREE.Fog(0xE8ECF1,80,150);
const camera=new THREE.PerspectiveCamera(40,container.clientWidth/container.clientHeight,0.1,500);
camera.position.set(0,10,28);
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setSize(container.clientWidth,container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
container.appendChild(renderer.domElement);
const controls=new THREE.OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=0.06;controls.target.set(0,8,0);
controls.maxPolarAngle=Math.PI/2;controls.minDistance=10;controls.maxDistance=50;

// LIGHTING
scene.add(new THREE.AmbientLight(0xffffff,0.55));
const sun=new THREE.DirectionalLight(0xfff8ee,1.6);sun.position.set(10,22,16);sun.castShadow=true;
sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-0.0001;sun.shadow.camera.left=-18;sun.shadow.camera.right=18;sun.shadow.camera.top=18;sun.shadow.camera.bottom=-4;
scene.add(sun);
scene.add(new THREE.DirectionalLight(0xd4e5ff,0.5).translateX(-10).translateY(12));
scene.add(new THREE.HemisphereLight(0xffffff,0xc0c0c0,0.35));

// MATERIALS
const aluMat=new THREE.MeshStandardMaterial({color:0xC8C8C8,roughness:0.15,metalness:0.92});
const wallMat=new THREE.MeshStandardMaterial({color:0xE8E4DE,roughness:0.85,metalness:0});
const glassMat=new THREE.MeshPhysicalMaterial({color:0xCCDDEE,transmission:0.85,roughness:0.05,metalness:0,ior:1.5,thickness:0.3,transparent:true,opacity:0.4});
const floorMat=new THREE.MeshStandardMaterial({color:0xD2CCC4,roughness:0.55,metalness:0.05});
const blackMat=new THREE.MeshStandardMaterial({color:0x1a1a1e,roughness:0.3,metalness:0.5});
const gymFloorMat=new THREE.MeshStandardMaterial({color:0xCFB88A,roughness:0.7});
const potMat=new THREE.MeshStandardMaterial({color:0x3a3a3a,roughness:0.6,metalness:0.1});
const soilMat=new THREE.MeshStandardMaterial({color:0x3e2a1a,roughness:0.95});
const leafMat=new THREE.MeshStandardMaterial({color:0x2d7a3a,roughness:0.7,side:THREE.DoubleSide});
const screenOff=new THREE.MeshBasicMaterial({color:0x111111});
const ledOff=new THREE.MeshBasicMaterial({color:0x333});
const ledPurple=new THREE.MeshBasicMaterial({color:0x7c3aed});
const ledGreen=new THREE.MeshBasicMaterial({color:0x22c55e});
const ledRed=new THREE.MeshBasicMaterial({color:0xef4444});
const cardMat=new THREE.MeshStandardMaterial({color:0x7c3aed,roughness:0.3,metalness:0.5});

// FLOOR
const floor=new THREE.Mesh(new THREE.PlaneGeometry(80,80),floorMat);
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);

// WALL
const wGrp=new THREE.Group();
const wall=new THREE.Mesh(new THREE.BoxGeometry(30,20,1),wallMat);
wall.position.set(0,10,-0.5);wall.castShadow=true;wall.receiveShadow=true;wGrp.add(wall);

// GYM INTERIOR (visible through glass) - back wall + warm floor
const gymBack=new THREE.Mesh(new THREE.BoxGeometry(12,16,0.3),new THREE.MeshStandardMaterial({color:0xD4C4A8}));
gymBack.position.set(0,8,-6);wGrp.add(gymBack);
const gymFloor=new THREE.Mesh(new THREE.PlaneGeometry(14,8),gymFloorMat);
gymFloor.rotation.x=-Math.PI/2;gymFloor.position.set(0,0.01,-4);wGrp.add(gymFloor);
// Gym ceiling light
const gymLight=new THREE.PointLight(0xfff0d4,0.8,15);gymLight.position.set(0,14,-3);wGrp.add(gymLight);

// === DOOR FRAME (aluminum, like reference) ===
// Transom frame (top bar above glass panel)
const tBar=new THREE.Mesh(new THREE.BoxGeometry(10.4,0.5,0.6),aluMat);tBar.position.set(0,17.75,0);tBar.castShadow=true;wGrp.add(tBar);
// Transom glass (frosted with HAIIL text)
const transGlass=new THREE.Mesh(new THREE.BoxGeometry(9.8,3.5,0.15),new THREE.MeshPhysicalMaterial({color:0xffffff,transmission:0.4,roughness:0.3,transparent:true,opacity:0.7}));
transGlass.position.set(0,16,0);wGrp.add(transGlass);
// HAIIL text on transom
const tCanvas=document.createElement('canvas');tCanvas.width=512;tCanvas.height=180;
const tCtx=tCanvas.getContext('2d');tCtx.clearRect(0,0,512,180);
tCtx.fillStyle='#166534';tCtx.font='bold 64px Arial';tCtx.textAlign='center';tCtx.letterSpacing='20px';
tCtx.fillText('H A I I L',256,100);
tCtx.fillStyle='#22863a';tCtx.font='18px Arial';tCtx.fillText('F I T N E S S',256,140);
const tTex=new THREE.CanvasTexture(tCanvas);
const tLabel=new THREE.Mesh(new THREE.PlaneGeometry(9.6,3.4),new THREE.MeshBasicMaterial({map:tTex,transparent:true}));
tLabel.position.set(0,16,0.08);wGrp.add(tLabel);

// Mid bar (separating transom from doors)
const mBar=new THREE.Mesh(new THREE.BoxGeometry(10.4,0.4,0.6),aluMat);mBar.position.set(0,14.1,0);mBar.castShadow=true;wGrp.add(mBar);
// Bottom bar
const bBar=new THREE.Mesh(new THREE.BoxGeometry(10.4,0.3,0.6),aluMat);bBar.position.set(0,0.15,0);bBar.castShadow=true;wGrp.add(bBar);
// Left frame
const lF=new THREE.Mesh(new THREE.BoxGeometry(0.4,18,0.6),aluMat);lF.position.set(-5,9,0);lF.castShadow=true;wGrp.add(lF);
// Right frame
const rF=new THREE.Mesh(new THREE.BoxGeometry(0.4,18,0.6),aluMat);rF.position.set(5,9,0);rF.castShadow=true;wGrp.add(rF);
// Center divider
const cDiv=new THREE.Mesh(new THREE.BoxGeometry(0.3,13.7,0.6),aluMat);cDiv.position.set(0,7.15,0);cDiv.castShadow=true;wGrp.add(cDiv);

// LEFT DOOR (static glass panel)
const glL=new THREE.Mesh(new THREE.BoxGeometry(4.4,13.5,0.12),glassMat);glL.position.set(-2.6,7.15,0);glL.castShadow=true;wGrp.add(glL);
// Left door aluminum border
const ldT=new THREE.Mesh(new THREE.BoxGeometry(4.6,0.25,0.4),aluMat);ldT.position.set(-2.6,13.95,0);wGrp.add(ldT);
const ldB=new THREE.Mesh(new THREE.BoxGeometry(4.6,0.25,0.4),aluMat);ldB.position.set(-2.6,0.45,0);wGrp.add(ldB);
// Left handle
const hL=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,3,16),aluMat);hL.position.set(-0.6,7,0.35);wGrp.add(hL);

// RIGHT DOOR (opens — pivot from RIGHT edge at x=4.8)
const doorR=new THREE.Group();doorR.position.set(4.8,0.3,0); // hinge at right frame edge
const glR=new THREE.Mesh(new THREE.BoxGeometry(4.4,13.5,0.12),glassMat);glR.position.set(-2.4,6.85,0);glR.castShadow=true;doorR.add(glR);
const drT=new THREE.Mesh(new THREE.BoxGeometry(4.6,0.25,0.4),aluMat);drT.position.set(-2.4,13.65,0);doorR.add(drT);
const drB=new THREE.Mesh(new THREE.BoxGeometry(4.6,0.25,0.4),aluMat);drB.position.set(-2.4,0.15,0);doorR.add(drB);
const drL2=new THREE.Mesh(new THREE.BoxGeometry(0.2,13.5,0.4),aluMat);drL2.position.set(-4.6,6.85,0);doorR.add(drL2);
const drR2=new THREE.Mesh(new THREE.BoxGeometry(0.2,13.5,0.4),aluMat);drR2.position.set(-0.15,6.85,0);doorR.add(drR2);
// Door handle
const hndl=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,3,16),aluMat);
hndl.position.set(-4.2,7,0.35);hndl.castShadow=true;doorR.add(hndl);
const hm1=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.12,0.25,16),aluMat);hm1.rotation.x=Math.PI/2;hm1.position.set(-4.2,8.3,0.2);doorR.add(hm1);
const hm2=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.12,0.25,16),aluMat);hm2.rotation.x=Math.PI/2;hm2.position.set(-4.2,5.7,0.2);doorR.add(hm2);
// Lock bolt
const bolt=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.12,0.8),aluMat);bolt.position.set(-4.7,7,0);doorR.add(bolt);
wGrp.add(doorR);

// === SCANNER/ACCESS CONTROL UNIT (flat black box with openable cover) ===
const scanGrp=new THREE.Group();scanGrp.position.set(6.5,7.5,0.3);
// Back shell (stays fixed)
const sBack=new THREE.Mesh(new THREE.BoxGeometry(1.8,3.2,0.25),blackMat);sBack.position.z=-0.12;sBack.castShadow=true;scanGrp.add(sBack);
// INTERNALS (visible when cover opens)
const internals=new THREE.Group();
const pcbMat2=new THREE.MeshStandardMaterial({color:0x0d5a2d,roughness:0.6,metalness:0.3});
const pcb=new THREE.Mesh(new THREE.BoxGeometry(1.4,2.6,0.06),pcbMat2);pcb.position.z=0;internals.add(pcb);
// ESP32 chip
const chip=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.8,0.1),new THREE.MeshStandardMaterial({color:0x1a1a1a,metalness:0.4}));chip.position.set(0,0.6,0.05);internals.add(chip);
// Antenna trace
const ant=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.1,0.07),new THREE.MeshStandardMaterial({color:0xb87333,roughness:0.3,metalness:0.9}));ant.position.set(0,1.1,0.05);internals.add(ant);
// Relay
const relay=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.4,0.2),new THREE.MeshStandardMaterial({color:0x2563eb}));relay.position.set(-0.3,-0.5,0.05);internals.add(relay);
// Capacitors
for(let i=0;i<3;i++){const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,0.15,8),new THREE.MeshStandardMaterial({color:0x222}));cap.rotation.x=Math.PI/2;cap.position.set(0.4+i*0.15,-0.3,0.05);internals.add(cap)}
// Wires inside
const iw1=new THREE.Mesh(new THREE.BoxGeometry(0.03,1.5,0.03),new THREE.MeshBasicMaterial({color:0xff0000}));iw1.position.set(0.55,0,0.05);internals.add(iw1);
const iw2=new THREE.Mesh(new THREE.BoxGeometry(0.03,1.5,0.03),new THREE.MeshBasicMaterial({color:0x000}));iw2.position.set(0.6,0,0.05);internals.add(iw2);
// LEDs on board
const bL1=new THREE.Mesh(new THREE.SphereGeometry(0.04,8,8),new THREE.MeshBasicMaterial({color:0x22c55e}));bL1.position.set(-0.5,1,0.05);internals.add(bL1);
const bL2=new THREE.Mesh(new THREE.SphereGeometry(0.04,8,8),new THREE.MeshBasicMaterial({color:0x3b82f6}));bL2.position.set(-0.5,0.85,0.05);internals.add(bL2);
scanGrp.add(internals);
// FRONT COVER (openable — pivots from top)
const coverGrp=new THREE.Group();coverGrp.position.set(0,1.6,0); // pivot at top of box
const cover=new THREE.Mesh(new THREE.BoxGeometry(1.8,3.2,0.12),blackMat);cover.position.set(0,-1.6,0.18);cover.castShadow=true;coverGrp.add(cover);
// Screen on cover
const screenMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.6),screenOff);screenMesh.position.set(0,-1.3,0.25);coverGrp.add(screenMesh);
// Camera lens
const lens=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.12,0.06,20),new THREE.MeshStandardMaterial({color:0x000,roughness:0,metalness:1}));lens.rotation.x=Math.PI/2;lens.position.set(0,-0.3,0.25);coverGrp.add(lens);
// LED strip
const scannerLedMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.4,0.08),ledOff);scannerLedMesh.position.set(0,-2.4,0.25);coverGrp.add(scannerLedMesh);
// NFC tap area
const nfcArea=new THREE.Mesh(new THREE.PlaneGeometry(0.8,0.5),new THREE.MeshBasicMaterial({color:0x222228}));nfcArea.position.set(0,-2.8,0.25);coverGrp.add(nfcArea);
// HAIIL logo
const sC=document.createElement('canvas');sC.width=140;sC.height=30;const sCx=sC.getContext('2d');sCx.fillStyle='#1a1a1e';sCx.fillRect(0,0,140,30);sCx.fillStyle='#555';sCx.font='bold 14px Arial';sCx.textAlign='center';sCx.fillText('HAIIL',70,20);
const sLogo=new THREE.Mesh(new THREE.PlaneGeometry(0.8,0.18),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sC)}));sLogo.position.set(0,-0.1,0.25);coverGrp.add(sLogo);
scanGrp.add(coverGrp);
// Scanner glow
const scanLight=new THREE.PointLight(0x7c3aed,0,6);scanLight.position.set(0,0,1.2);scanGrp.add(scanLight);
wGrp.add(scanGrp);

// === REALISTIC PLANTS ===
function makePlant(x,z,potH,potR,type){
  const g=new THREE.Group();g.position.set(x,0,z);
  // Pot (tapered ceramic)
  const pot=new THREE.Mesh(new THREE.CylinderGeometry(potR,potR*0.7,potH,24),potMat);pot.position.y=potH/2;pot.castShadow=true;pot.receiveShadow=true;g.add(pot);
  // Pot rim
  const rim=new THREE.Mesh(new THREE.TorusGeometry(potR+0.03,0.05,8,24),potMat);rim.position.y=potH;rim.rotation.x=Math.PI/2;g.add(rim);
  // Soil with slight bump
  const soil=new THREE.Mesh(new THREE.SphereGeometry(potR-0.05,16,8,0,Math.PI*2,0,Math.PI/2),soilMat);soil.position.y=potH-0.05;g.add(soil);
  const stemMat=new THREE.MeshStandardMaterial({color:0x3d6b2e,roughness:0.8});
  if(type==='tall'){// Tall plant with multiple stems and drooping leaves
    for(let s=0;s<3;s++){const sH=1.5+Math.random()*1;const stem=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.05,sH,6),stemMat);
      const sx=(Math.random()-0.5)*0.3,sz=(Math.random()-0.5)*0.3;stem.position.set(sx,potH+sH/2,sz);stem.rotation.set((Math.random()-0.5)*0.15,0,(Math.random()-0.5)*0.15);g.add(stem);
      for(let l=0;l<6;l++){const lS=0.3+Math.random()*0.25;const lGeo=new THREE.PlaneGeometry(lS,lS*2.5);const lf=new THREE.Mesh(lGeo,new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(0.28+Math.random()*0.06,0.6+Math.random()*0.2,0.3+Math.random()*0.15),roughness:0.7,side:THREE.DoubleSide}));
        const ly=potH+0.5+l*sH/6;const la=s*2.1+l*0.9;lf.position.set(sx+Math.cos(la)*0.2,ly,sz+Math.sin(la)*0.2);
        lf.rotation.set(0.3+Math.random()*0.6,la,Math.random()*0.3);lf.castShadow=true;g.add(lf)}}
  } else {// Bushy round plant
    for(let s=0;s<5;s++){const sH=0.6+Math.random()*0.5;const stem=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.04,sH,6),stemMat);
      const sa=s*Math.PI*2/5;const sr=0.15;stem.position.set(Math.cos(sa)*sr,potH+sH/2,Math.sin(sa)*sr);stem.rotation.set((Math.random()-0.5)*0.3,0,(Math.random()-0.5)*0.3);g.add(stem);
      for(let l=0;l<4;l++){const lS=0.2+Math.random()*0.2;const lGeo=new THREE.CircleGeometry(lS,6);const lf=new THREE.Mesh(lGeo,new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(0.27+Math.random()*0.08,0.55+Math.random()*0.25,0.25+Math.random()*0.2),roughness:0.65,side:THREE.DoubleSide}));
        const ly=potH+0.3+l*sH/4;const la=sa+l*0.7;lf.position.set(Math.cos(la)*(0.15+l*0.08),ly,Math.sin(la)*(0.15+l*0.08));
        lf.rotation.set(0.4+Math.random()*0.5,la,Math.random()*0.4);lf.castShadow=true;g.add(lf)}}
  }
  return g;
}
scene.add(makePlant(-7.5,2.5,1.8,0.65,'tall'));
scene.add(makePlant(9,2,1.4,0.55,'bushy'));
scene.add(makePlant(-9.5,4,1.2,0.5,'bushy'));

scene.add(wGrp);

// MEMBERSHIP CARD
const cardGrp=new THREE.Group();
const cardBody=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.4,0.03),cardMat);cardGrp.add(cardBody);
const cCanvas=document.createElement('canvas');cCanvas.width=220;cCanvas.height=140;
const cCtx=cCanvas.getContext('2d');
const cGrad=cCtx.createLinearGradient(0,0,220,140);cGrad.addColorStop(0,'#7c3aed');cGrad.addColorStop(1,'#3b82f6');
cCtx.fillStyle=cGrad;cCtx.fillRect(0,0,220,140);
cCtx.fillStyle='#fff';cCtx.font='bold 18px Arial';cCtx.fillText('HAIIL',12,28);
cCtx.font='9px Arial';cCtx.fillText('MEMBERSHIP',12,42);
cCtx.fillStyle='rgba(255,255,255,0.5)';cCtx.font='12px Arial';cCtx.fillText('**** **** 4821',12,85);
cCtx.fillStyle='#fff';cCtx.font='bold 11px Arial';cCtx.fillText('ABEBE TADESSE',12,110);
const cardFace=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.4),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cCanvas)}));
cardFace.position.z=0.02;cardGrp.add(cardFace);
const nfcChip=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.3,0.015),new THREE.MeshStandardMaterial({color:0xffd700,metalness:0.9,roughness:0.2}));
nfcChip.position.set(-0.4,0.25,0.02);cardGrp.add(nfcChip);
cardGrp.position.set(14,8,4);cardGrp.visible=false;scene.add(cardGrp);

// RESIZE
window.addEventListener('resize',()=>{camera.aspect=container.clientWidth/container.clientHeight;camera.updateProjectionMatrix();renderer.setSize(container.clientWidth,container.clientHeight)});

// RENDER
function animate(){requestAnimationFrame(animate);TWEEN.update();controls.update();renderer.render(scene,camera)}
animate();

// HELPERS
function moveCamera(x,y,z,tx,ty,tz,dur){
  new TWEEN.Tween(camera.position).to({x,y,z},dur).easing(TWEEN.Easing.Cubic.InOut).start();
  new TWEEN.Tween(controls.target).to({x:tx,y:ty,z:tz},dur).easing(TWEEN.Easing.Cubic.InOut).start();
}
function setScannerState(s){
  if(s==='idle'){scannerLedMesh.material=ledOff;screenMesh.material=screenOff;scanLight.intensity=0}
  else if(s==='scanning'){scannerLedMesh.material=ledPurple;screenMesh.material=new THREE.MeshBasicMaterial({color:0x7c3aed});scanLight.color.setHex(0x7c3aed);scanLight.intensity=2}
  else if(s==='success'){scannerLedMesh.material=ledGreen;screenMesh.material=new THREE.MeshBasicMaterial({color:0x22c55e});scanLight.color.setHex(0x22c55e);scanLight.intensity=4}
  else if(s==='fail'){scannerLedMesh.material=ledRed;screenMesh.material=new THREE.MeshBasicMaterial({color:0xef4444});scanLight.color.setHex(0xef4444);scanLight.intensity=4}
}
function animateCardIn(){cardGrp.visible=true;cardGrp.position.set(12,8,5);cardGrp.rotation.set(0,0.4,0.05);
  new TWEEN.Tween(cardGrp.position).to({x:7,y:7.5,z:1.5},1000).easing(TWEEN.Easing.Cubic.Out).start();
  new TWEEN.Tween(cardGrp.rotation).to({x:0,y:0.05,z:0},1000).easing(TWEEN.Easing.Cubic.Out).start()}
function animateCardOut(){new TWEEN.Tween(cardGrp.position).to({x:12,y:9,z:5},700).easing(TWEEN.Easing.Cubic.In).onComplete(()=>cardGrp.visible=false).start()}
function openDoor(){
  new TWEEN.Tween(doorR.rotation).to({y:Math.PI/2},1200).easing(TWEEN.Easing.Cubic.InOut).start();
  new TWEEN.Tween(bolt.position).to({x:-4.3},250).start()}
function closeDoor(){
  new TWEEN.Tween(doorR.rotation).to({y:0},1000).easing(TWEEN.Easing.Cubic.InOut).start();
  new TWEEN.Tween(bolt.position).to({x:-4.7},250).delay(800).start()}
// HARDWARE INSPECT (open/close scanner cover)
let boxOpen=false;
window.toggleHardwareInspect=function(){
  if(isAnimating)return;
  boxOpen=!boxOpen;
  moveCamera(8,8,8,6.5,7.5,0,1000);
  new TWEEN.Tween(coverGrp.rotation).to({x:boxOpen?-Math.PI/1.8:0},800).easing(TWEEN.Easing.Cubic.InOut).start();
  addLog('system',boxOpen?'Scanner cover opened — internals exposed.':'Scanner cover closed.');
};

// SIMULATION
window.simulateAccess=async function(type){
  if(isAnimating)return;isAnimating=true;setBtns(true);
  const name=memberNames[Math.floor(Math.random()*memberNames.length)];
  moveCamera(7,8,10,6.5,7.5,0,1000);animateCardIn();
  currentState='scanning';setScannerState('scanning');
  setStatus('scanning','Card Detected — Scanning...');addLog('scan','Membership card presented...');playTone(800,0.1,'sine');
  await sleep(1800);
  setStatus('scanning',`Verifying ${name.split(' ')[0]}...`);addLog('system',`ID: HM-${Math.floor(Math.random()*9000+1000)}. Cloud verify...`);
  new TWEEN.Tween(scanLight).to({intensity:0.5},250).yoyo(true).repeat(5).start();
  await sleep(1500);animateCardOut();await sleep(500);

  if(type==='success'){
    setScannerState('success');setStatus('success',`✓ Access Granted — ${name}`);
    addLog('granted',`${name} — Active. Door unlocking...`);
    playTone(523,0.15,'sine');setTimeout(()=>playTone(659,0.15,'sine'),150);setTimeout(()=>playTone(784,0.2,'sine'),300);
    moveCamera(0,8,18,0,7,0,1200);await sleep(600);
    openDoor();addLog('lock','Solenoid → Bolt retracted → Door open');
    await sleep(1500);moveCamera(-1,6,6,-2,7,-4,3000);await sleep(4000);
    moveCamera(0,8,18,0,7,0,1000);closeDoor();addLog('lock','Door closing...');
    await sleep(1500);addLog('lock','Secured.');
  } else if(type==='payment'){
    setScannerState('fail');setStatus('fail',`✕ Denied — ${name} — Payment Overdue`);
    addLog('denied',`${name} — Overdue. DENIED.`);playTone(200,0.3,'square');setTimeout(()=>playTone(150,0.3,'square'),300);
    moveCamera(5,9,14,6.5,7.5,0,800);await sleep(3000);
  } else {
    setScannerState('fail');setStatus('fail','✕ Denied — Unknown');
    addLog('denied','Not registered.');playTone(200,0.3,'square');setTimeout(()=>playTone(150,0.3,'square'),300);
    moveCamera(5,9,14,6.5,7.5,0,800);await sleep(3000);
  }
  await window.resetSystem();
};
window.resetSystem=async function(){moveCamera(0,10,28,0,8,0,1500);currentState='idle';setScannerState('idle');
  setStatus('','System Ready — Awaiting Scan');statusDot.className='status-dot';closeDoor();cardGrp.visible=false;isAnimating=false;setBtns(false)};

// PARTICLES
(function(){const c=document.getElementById('particles'),x=c.getContext('2d');let ps=[];
function rs(){c.width=innerWidth;c.height=innerHeight}rs();addEventListener('resize',rs);
class P{constructor(){this.r()}r(){this.x=Math.random()*c.width;this.y=Math.random()*c.height;this.s=Math.random()*1.5+.5;this.sx=(Math.random()-.5)*.3;this.sy=(Math.random()-.5)*.3;this.o=Math.random()*.5+.1}u(){this.x+=this.sx;this.y+=this.sy;if(this.x<0||this.x>c.width||this.y<0||this.y>c.height)this.r()}d(){x.beginPath();x.arc(this.x,this.y,this.s,0,Math.PI*2);x.fillStyle=`rgba(124,58,237,${this.o})`;x.fill()}}
for(let i=0;i<50;i++)ps.push(new P());
(function a(){x.clearRect(0,0,c.width,c.height);ps.forEach(p=>{p.u();p.d()});
for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){const dx=ps[i].x-ps[j].x,dy=ps[i].y-ps[j].y,d=Math.sqrt(dx*dx+dy*dy);if(d<100){x.beginPath();x.strokeStyle=`rgba(124,58,237,${.04*(1-d/100)})`;x.lineWidth=.5;x.moveTo(ps[i].x,ps[i].y);x.lineTo(ps[j].x,ps[j].y);x.stroke()}}
requestAnimationFrame(a)})()})();

addLog('system','3D Engine loaded. Scanner ready.');
camera.position.set(0,25,50);moveCamera(0,10,28,0,8,0,2500);
