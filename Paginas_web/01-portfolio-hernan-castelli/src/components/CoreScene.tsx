import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';

import type { Group } from 'three';
import { SceneBoundary, StudioEnvironment } from './SceneSupport';
import { GravityField } from './GravityField';
import type { GravityPointer } from './GravityField';
function Orbit({index,running}:{index:number;running:boolean}){
 const ref=useRef<Group>(null);
 useFrame((_,delta)=>{if(ref.current&&running)ref.current.rotation.z+=Math.min(delta,.04)*(.16+index*.07)*(index%2?-1:1);});
 return <group rotation={[[1.05,.3,.25],[.35,1.2,.1],[.9,-.6,-.4]][index] as [number,number,number]}><group ref={ref}>
 <mesh><torusGeometry args={[1.65+index*.27,.008,6,140]}/><meshBasicMaterial color="#68d7e5" transparent opacity={.5}/></mesh>
 <mesh><torusGeometry args={[1.65+index*.27,.028,8,100,1.5]}/><meshBasicMaterial color="#adffff"/></mesh>
 {Array.from({length:24},(_,i)=>{const a=i*Math.PI/12;return <mesh key={i} position={[Math.cos(a)*(1.65+index*.27),Math.sin(a)*(1.65+index*.27),0]} rotation={[0,0,a]}><boxGeometry args={[.065,.014,.012]}/><meshBasicMaterial color="#68f3ff" transparent opacity={.7}/></mesh>;})}
 <mesh position={[1.65+index*.27,0,0]}><octahedronGeometry args={[.095]}/><meshBasicMaterial color="#d9ffff"/></mesh>
 </group></group>;
}
function Reactor({running}:{running:boolean}){
 return <><group position={[0,.25,0]}>{[0,1,2].map(index=><Orbit key={index} index={index} running={running}/>)}</group><group position={[0,-1.8,0]}><mesh><cylinderGeometry args={[1.65,1.95,.16,80]}/><meshStandardMaterial color="#0c1e29" metalness={.9} roughness={.3}/></mesh>{[1.25,1.7,2.15].map(radius=><mesh key={radius} rotation={[-Math.PI/2,0,0]} position={[0,.1,0]}><torusGeometry args={[radius,.012,6,120]}/><meshBasicMaterial color="#3ce1ec" transparent opacity={.5}/></mesh>)}</group></>;
}
export default function CoreScene({running}:{running:boolean}){
 const pointer=useRef<GravityPointer>({x:0,y:0,active:false}); return <div className="gravity-surface" onPointerMove={event=>{if(event.pointerType!=='mouse'||!running)return;const rect=event.currentTarget.getBoundingClientRect();pointer.current={x:(event.clientX-rect.left)/rect.width*2-1,y:1-(event.clientY-rect.top)/rect.height*2,active:true};}} onPointerLeave={()=>{pointer.current.active=false;}}><span className="gravity-hint">MOVÉ EL CURSOR · CAMPO GRAVITATORIO</span><SceneBoundary><Canvas dpr={[1,1.5]} frameloop={running?'always':'demand'} camera={{position:[0,1.2,7.4],fov:44}} gl={{antialias:true,alpha:true,powerPreference:'low-power'}} fallback={<div className="core-fallback">HC</div>}><StudioEnvironment/><ambientLight intensity={.7}/><pointLight position={[2,3,4]} intensity={26} color="#a8ffff"/><pointLight position={[-3,-1,2]} intensity={12} color="#19d3ed"/><Reactor running={running}/><GravityField running={running} pointer={pointer}/></Canvas></SceneBoundary></div>;
}


