import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export function createEngineeringWorld(renderer:T.WebGLRenderer){
  const scene=new T.Scene();scene.background=new T.Color('#040b13');scene.fog=new T.Fog('#040b13',22,62);
  const textures:T.Texture[]=[];
  function texture(draw:(ctx:CanvasRenderingContext2D)=>void,w=1024,h=512){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d')!;draw(ctx);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);return tex}
  // Microstructure is generated once, not per frame. Linear maps encode physical detail.
  function grain(brushed=false){const tex=texture(c=>{const data=c.createImageData(256,256);let seed=37;for(let y=0;y<256;y++)for(let x=0;x<256;x++){seed=(seed*1664525+1013904223)>>>0;const value=150+(seed%55)+(brushed?Math.sin(y*2.7)*18:0);const i=(y*256+x)*4;data.data[i]=data.data[i+1]=data.data[i+2]=value;data.data[i+3]=255}c.putImageData(data,0,0)},256,256);tex.colorSpace=T.NoColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(4,4);return tex}
  const brushed=grain(true),moulded=grain(),solderMask=grain();
  const room=new RoomEnvironment();const pmrem=new T.PMREMGenerator(renderer);const environment=pmrem.fromScene(room,.08);scene.environment=environment.texture;scene.environmentIntensity=.42;room.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe3eaf0,0x17212a,.85));
  const key=new T.DirectionalLight(0xffefdc,4.1);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:30});key.shadow.bias=-.0005;key.shadow.normalBias=.025;scene.add(key,key.target);
  const fill=new T.PointLight(0x91c5d3,14,18);scene.add(fill);
  const copper=new T.MeshStandardMaterial({color:0xa67847,metalness:.87,roughness:.47,roughnessMap:brushed,bumpMap:brushed,bumpScale:.007});
  const silver=new T.MeshStandardMaterial({color:0xb9bec0,metalness:.88,roughness:.48,roughnessMap:brushed,bumpMap:brushed,bumpScale:.012});
  const shell=new T.MeshStandardMaterial({color:0xc4c3bc,metalness:.05,roughness:.7,bumpMap:moulded,bumpScale:.014});
  const black=new T.MeshStandardMaterial({color:0x171a1b,metalness:.02,roughness:.72,bumpMap:moulded,bumpScale:.01});
  const rubber=new T.MeshStandardMaterial({color:0x090c10,roughness:.88});
  const cyan=new T.MeshStandardMaterial({color:0x86d7e0,emissive:0x21a3b2,emissiveIntensity:.25,metalness:.4,roughness:.3});
  const boardMat=new T.MeshStandardMaterial({color:0x173c32,metalness:.05,roughness:.65,bumpMap:solderMask,bumpScale:.008});
  function mesh(g:T.Group,geo:T.BufferGeometry,mat:T.Material,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m}
  function box(g:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,mat:T.Material=black,r=.035){return mesh(g,new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/4,h/4,d/4)),mat,x,y,z)}
  function cyl(g:T.Group,r:number,h:number,x:number,y:number,z:number,mat:T.Material=silver){return mesh(g,new T.CylinderGeometry(r,r,h,32),mat,x,y,z)}
  function rod(g:T.Group,a:T.Vector3,b:T.Vector3,r:number,mat:T.Material=silver){const m=cyl(g,r,a.distanceTo(b),0,0,0,mat);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());return m}
  function cable(g:T.Group,points:T.Vector3[],r=.045,mat:T.Material=rubber){return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points),32,r,8,false),mat)}
  function plane(g:T.Group,w:number,h:number,tex:T.Texture,x:number,y:number,z:number,top=false,emissive=false){const m=mesh(g,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:emissive?.3:.63,bumpMap:top?solderMask:null,bumpScale:.008,emissive:emissive?0xffffff:0x000000,emissiveMap:emissive?tex:null,emissiveIntensity:emissive?.4:0}),x,y,z);if(top)m.rotation.x=-Math.PI/2;return m}
  function label(g:T.Group,text:string,w:number,x:number,y:number,z:number,top=false){const tex=texture(c=>{c.fillStyle='#b5c3c5';c.font='500 54px monospace';c.textAlign='center';c.fillText(text,512,170)},1024,256);const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});const m=mesh(g,new T.PlaneGeometry(w,w/4),mat,x,y,z);if(top)m.rotation.x=-Math.PI/2;return m}
  function screw(g:T.Group,x:number,y:number,z:number){cyl(g,.075,.035,x,y,z);box(g,.09,.006,.018,x,y+.02,z,rubber,.001)}
  const stations:T.Group[]=[];
  for(let i=0;i<5;i++){const group=new T.Group();group.position.x=i*14;scene.add(group);stations.push(group);box(group,10,.25,7,0,-.32,0,new T.MeshStandardMaterial({color:0x18252b,metalness:.08,roughness:.83,bumpMap:moulded,bumpScale:.012}),.08);box(group,10,.03,.025,0,-.16,3.47,cyan,.005)}
  const board=stations[0];box(board,8,.13,5.2,0,0,0,boardMat,.055);
  const traces=texture(c=>{c.fillStyle='#244939';c.fillRect(0,0,1024,640);c.strokeStyle='#3c6452';c.lineWidth=2.7;for(let i=0;i<28;i++){const y=65+i*18;c.beginPath();c.moveTo(28,y);c.lineTo(240+i%4*20,y);c.lineTo(305+i%4*20,y+30);c.lineTo(440,y+30);c.stroke();c.beginPath();c.moveTo(1024-28,y);c.lineTo(760-i%4*20,y);c.lineTo(695-i%4*20,y+30);c.lineTo(585,y+30);c.stroke();for(const x of [30,240+i%4*20,785]){c.beginPath();c.arc(x,y,3.3,0,Math.PI*2);c.fillStyle='#ceab69';c.fill()}}c.strokeStyle='#648582';c.lineWidth=1;c.strokeRect(18,18,988,604);c.fillStyle='#ccdbcf';c.font='14px monospace';for(let i=0;i<10;i++)c.fillText('R'+(i+1),90+i*85,540);c.fillText('NEXUS / EMBEDDED SYSTEMS',28,35);c.strokeStyle='#c3cdbb';c.lineWidth=1.3;for(let i=0;i<8;i++){c.strokeRect(65+i*120,115,35,21);c.fillText('C'+(i+1),65+i*120,105)}for(let i=0;i<35;i++){const x=43+(i*127)%940,y=70+(i*71)%500;c.strokeStyle='#d0b078';c.beginPath();c.arc(x,y,3.6,0,Math.PI*2);c.stroke();c.fillStyle='#10291e';c.beginPath();c.arc(x,y,1.8,0,Math.PI*2);c.fill()}},1024,640);
  plane(board,7.94,5.14,traces,0,.071,0,true);
  box(board,1.65,.22,1.65,0,.19,0,black,.07);label(board,'NEXUS',1.25,0,.308,-.13,true);label(board,'MCU · 32 BIT',.95,0,.31,.27,true);
  for(let i=0;i<16;i++){const p=-.73+i*.097;for(const side of [-1,1]){box(board,.048,.035,.3,p,.105,side*.98,silver,.008);box(board,.3,.035,.048,side*.98,.105,p,silver,.008)}}
  for(let i=0;i<8;i++){const x=-3.4+i*.94;const r=.14+(i%3)*.025,h=.38+(i%3)*.1,z=1.65+(i%2)*.12;const cap=cyl(board,r,h,x,.09+h/2,z,silver);const sleeveMap=texture(c=>{c.fillStyle='#17201e';c.fillRect(0,0,512,256);c.fillStyle='#bdc7b7';c.font='23px monospace';c.fillText('100 µF',55,90);c.fillText('25 V',55,132);c.fillStyle='#536d64';c.fillRect(350,0,45,256)},512,256);cyl(board,r+.004,h-.065,x,.075+(h-.065)/2,z,new T.MeshStandardMaterial({map:sleeveMap,roughness:.75,bumpMap:moulded,bumpScale:.006}));box(board,r*1.3,.006,.016,x,.093+h,z,black,.001);box(board,.016,.006,r*1.3,x,.094+h,z,black,.001);for(let j=0;j<2;j++){box(board,.3,.14,.18,x,.14,-1.5+j*.5,black,.02);box(board,.055,.145,.19,x-.125,.14,-1.5+j*.5,silver,.01);box(board,.055,.145,.19,x+.125,.14,-1.5+j*.5,silver,.01)}cap.name='Aluminium capacitor'}
  box(board,2.3,.35,.45,-2.3,.25,-2.1,black);for(let i=0;i<10;i++){const pin=cyl(board,.038,.55,-3.3+i*.22,.54,-2.1,copper);pin.name='Header pin'}
  box(board,.7,.35,.6,2.75,.25,-1.85,silver,.055);box(board,.48,.17,.02,2.75,.28,-1.54,black,.025);
  for(const x of [-3.7,3.7])for(const z of [-2.3,2.3])screw(board,x,.1,z);
  label(board,'REV 01 / SIGNAL LAB',2,-2,.09,.75,true);
  const scope=stations[1];box(scope,5.5,3.15,2.1,0,1.48,0,shell,.16);box(scope,5.28,2.92,.16,0,1.48,1.06,black,.12);box(scope,3.6,2.25,.1,-.65,1.62,1.17,rubber,.08);
  const screen=texture(c=>{c.fillStyle='#04131b';c.fillRect(0,0,1024,640);c.strokeStyle='#174149';c.lineWidth=1;for(let i=0;i<=10;i++){c.beginPath();c.moveTo(i*102.4,0);c.lineTo(i*102.4,640);c.stroke()}for(let i=0;i<=8;i++){c.beginPath();c.moveTo(0,i*80);c.lineTo(1024,i*80);c.stroke()}c.strokeStyle='#60ebf1';c.lineWidth=4;c.shadowBlur=9;c.shadowColor='#4defff';c.beginPath();for(let i=0;i<1024;i++){const y=325-Math.sin(i/1024*Math.PI*6)*175;i?c.lineTo(i,y):c.moveTo(i,y)}c.stroke();c.shadowBlur=0;c.fillStyle='#c9e4e6';c.font='22px monospace';c.fillText('CH1  1.00 V    M 250 ms    TRIGGERED',35,38);c.fillStyle='#68e7eb';c.fillText('f = 3.00 Hz      Vpp = 2.00 V',35,604)},1024,640);
  plane(scope,3.35,2.08,screen,-.65,1.62,1.231,false,true);label(scope,'NEXUS / DIGITAL OSCILLOSCOPE',3.5,-.7,2.84,1.16);
  for(let i=0;i<3;i++){const knob=cyl(scope,.21,.16,2.0,.86+i*.65,1.22,black);knob.rotation.x=Math.PI/2;const face=cyl(scope,.17,.015,2,.86+i*.65,1.31,silver);face.rotation.x=Math.PI/2;box(scope,.025,.12,.015,2,.91+i*.65,1.325,black,.003);label(scope,['LEVEL','SCALE','TIME'][i],.53,1.46,.84+i*.65,1.17)}
  for(let i=0;i<6;i++)box(scope,.32,.13,.08,-2.12+i*.57,.34,1.19,shell,.03);
  for(let i=0;i<3;i++){const plug=cyl(scope,.12,.19,.75+i*.55,.27,1.29,silver);plug.rotation.x=Math.PI/2}
  cable(scope,[new T.Vector3(.75,.27,1.4),new T.Vector3(.5,-.05,2.5),new T.Vector3(-2,-.08,2.7),new T.Vector3(-3,-.06,1.3)]);box(scope,.14,.12,1,-3,-.04,.9,black);
  for(const x of [-1.8,1.8])box(scope,.7,.16,1.3,x,-.17,0,rubber,.05);
  const robot=stations[2];cyl(robot,1.05,.2,0,-.07,0,silver);cyl(robot,.75,.45,0,.23,0,black);const arm=new T.Group();arm.position.y=.5;robot.add(arm);
  box(arm,.82,2.25,.76,0,1.05,0,shell,.15);for(const z of [-.43,.43]){const joint=cyl(arm,.49,.13,0,.25,z,silver);joint.rotation.x=Math.PI/2}
  const elbow=new T.Group();elbow.position.set(0,2.12,0);arm.add(elbow);const bearing=cyl(elbow,.48,1,0,0,0,black);bearing.rotation.x=Math.PI/2;
  box(elbow,2.35,.58,.65,1.05,0,0,shell,.14);box(elbow,1.5,.09,.68,1.1,.32,0,copper,.03);const wrist=cyl(elbow,.31,.8,2.2,0,0,silver);wrist.rotation.z=Math.PI/2;
  box(elbow,.3,.8,.5,2.52,-.25,0,black,.07);for(const z of [-.24,.24])box(elbow,.18,.65,.13,2.6,-.7,z,silver,.035);
  cable(arm,[new T.Vector3(-.4,.1,-.5),new T.Vector3(-.65,1.4,-.5),new T.Vector3(0,2.45,-.52),new T.Vector3(1.6,2.4,-.52)]);
  box(robot,2.7,.09,1.8,2.8,-.12,1.55,boardMat);box(robot,.75,.16,.75,2.8,.01,1.55,black);for(let i=0;i<10;i++)box(robot,.05,.025,.2,2.37+i*.096,-.02,2.05,silver,.005);
  label(robot,'EMBEDDED CONTROL',2.5,2.8,-.055,.98,true);
  const antenna=stations[3];box(antenna,2,.12,2,0,-.1,0,silver);cyl(antenna,.14,2.2,0,1,0,silver);const head=new T.Group();head.position.y=2.5;head.rotation.x=-.32;antenna.add(head);
  const profile=[];for(let i=0;i<=32;i++){const r=i/32*1.65;profile.push(new T.Vector2(r,.27*r*r))}const dish=mesh(head,new T.LatheGeometry(profile,64),new T.MeshStandardMaterial({color:0xb3bec6,metalness:.85,roughness:.49,roughnessMap:brushed,bumpMap:brushed,bumpScale:.014,side:T.DoubleSide}));dish.rotation.x=Math.PI/2;mesh(head,new T.TorusGeometry(1.65,.023,10,80),silver,0,0,.735);
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3;rod(head,new T.Vector3(Math.cos(a)*1.35,Math.sin(a)*1.35,-.5),new T.Vector3(0,0,1.25),.025)}
  const receiver=cyl(head,.14,.42,0,0,1.25,copper);receiver.rotation.x=Math.PI/2;cable(antenna,[new T.Vector3(0,2.5,1),new T.Vector3(.3,1.5,.5),new T.Vector3(.2,0,.6),new T.Vector3(1.8,-.1,1.5)]);
  box(antenna,1.5,.45,1,2,.1,1.5,black);for(let i=0;i<3;i++){cyl(antenna,.04,.08,1.6+i*.25,.37,1.5,cyan)}
  const waves:T.Mesh[]=[];for(let i=0;i<3;i++){const ring=mesh(head,new T.TorusGeometry(1+i*.4,.008,6,64),new T.MeshBasicMaterial({color:0x58c9dd,transparent:true,opacity:.22}),0,0,.75+i*.6);ring.castShadow=false;waves.push(ring)}
  const core=stations[4];cyl(core,1.65,.22,0,-.04,0,black);cyl(core,1.48,.06,0,.09,0,silver);const crystal=mesh(core,new T.OctahedronGeometry(1),new T.MeshPhysicalMaterial({color:0x44cde2,metalness:.55,roughness:.13,clearcoat:1,emissive:0x075f74,emissiveIntensity:.55}),0,2,0);
  for(let i=0;i<3;i++){const ring=mesh(core,new T.TorusGeometry(1.8+i*.18,.023,12,96),i===2?copper:silver,0,2,0);ring.rotation.set(.45+i*.6,i*.8,.3)}
  const floor=new T.Mesh(new T.PlaneGeometry(110,40),new T.MeshStandardMaterial({color:0x071019,metalness:.05,roughness:.9,bumpMap:moulded,bumpScale:.015}));floor.rotation.x=-Math.PI/2;floor.position.set(28,-.49,0);floor.receiveShadow=true;scene.add(floor);
  const camera=new T.PerspectiveCamera(38,1,.1,100);
  const targetHeights=[.25,1.3,1.4,2,1.8];const angles=[.55,-.3,.55,-.38,.6];
  function update(t:number,aspect:number){const stage=Math.min(4,Math.floor(t/2.6));const p=(t-stage*2.6)/2.6;const blend=0;const next=Math.min(4,stage+1);stations.forEach((group,i)=>{group.visible=i===stage||(blend>0&&i===next)});const x=(stage+blend)*14;const height=T.MathUtils.lerp(targetHeights[stage],targetHeights[next],blend);const angle=T.MathUtils.lerp(angles[stage],angles[next],blend)+p*.11;const distance=(stage===0?11.4:9.8)*Math.max(1,.85/aspect);camera.position.set(x+Math.sin(angle)*distance,height+distance*.42,Math.cos(angle)*distance);camera.lookAt(x,height-.3,0);key.position.set(x-3,9,5);key.target.position.set(x,0,0);fill.position.set(x+4,4,-3);arm.rotation.y=Math.sin(t*.7)*.16;elbow.rotation.z=-.15+Math.sin(t*.8)*.13;crystal.rotation.set(t*.15,t*.32,.1);waves.forEach((ring,i)=>{ring.scale.setScalar(1+((t*.23+i*.33)%1)*.2)});return stage}
  function dispose(){const geometries=new Set<T.BufferGeometry>();const materials=new Set<T.Material>();scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line){geometries.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m))}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());environment.dispose()}
  return {scene,camera,update,dispose};
}




