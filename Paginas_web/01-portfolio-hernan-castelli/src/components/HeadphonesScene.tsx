import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Group } from 'three';
import { Pause, Play } from 'lucide-react';
import { SceneBoundary, StudioEnvironment, useSceneActivity } from './SceneSupport';
// Original volumetric over-ear model with a padded headband and metallic shells.
function Headphones({running,finish}:{running:boolean;finish:string}){
 const model=useRef<Group>(null);
 const curves=useMemo(()=>[-.19,.19].map(z=>new CatmullRomCurve3(Array.from({length:49},(_,i)=>{const a=i/48*Math.PI;return new Vector3(Math.cos(a)*1.22,.25+Math.sin(a)*1.55,z);}))),[]);
 const padding=useMemo(()=>new CatmullRomCurve3(Array.from({length:37},(_,i)=>{const a=.2+i/36*(Math.PI-.4);return new Vector3(Math.cos(a)*1.17,.23+Math.sin(a)*1.45,0);})),[]);
 useFrame((state,delta)=>{if(model.current&&running){model.current.rotation.y+=Math.min(delta,.04)*.44;model.current.position.y=Math.sin(state.clock.elapsedTime*.7)*.055;}});
 return <group ref={model} rotation={[.08,-.55,-.08]}>
 {curves.map((curve,i)=><mesh key={i}><tubeGeometry args={[curve,64,.055,10,false]}/><meshPhysicalMaterial color="#b8c5ce" metalness={.95} roughness={.22} clearcoat={1}/></mesh>)}
 <mesh><tubeGeometry args={[padding,56,.11,12,false]}/><meshStandardMaterial color="#202a31" roughness={.85}/></mesh>
 {[-1,1].map(side=><group key={side} position={[side*1.18,-.29,0]} rotation={[0,0,side*.08]}>
 <mesh position={[0,.42,0]}><boxGeometry args={[.09,.64,.23]}/><meshPhysicalMaterial color="#b4c6d0" metalness={.95} roughness={.23}/></mesh>
 <group rotation={[0,0,Math.PI/2]} scale={[1.28,1,1]}>
 <mesh><cylinderGeometry args={[.54,.54,.26,64]}/><meshPhysicalMaterial color={finish==='Grafito'?'#25313d':'#81919e'} metalness={.92} roughness={.27} clearcoat={1}/></mesh>
 <mesh position={[0,-side*.15,0]}><cylinderGeometry args={[.46,.51,.07,64]}/><meshPhysicalMaterial color={finish==='Grafito'?'#354552':'#c4d0d7'} metalness={1} roughness={.2}/></mesh>
 <mesh position={[0,-side*.197,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.39,.012,8,64]}/><meshBasicMaterial color="#67f7ff"/></mesh>
 <mesh position={[0,side*.22,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.405,.135,20,64]}/><meshStandardMaterial color="#151c22" roughness={.94}/></mesh>
 <mesh position={[0,side*.235,0]}><cylinderGeometry args={[.32,.32,.026,48]}/><meshStandardMaterial color="#080e13" roughness={1}/></mesh>
 {Array.from({length:7},(_,i)=><mesh key={i} position={[(i-3)*.067,side*.253,0]}><boxGeometry args={[.012,.009,.38-Math.abs(i-3)*.05]}/><meshStandardMaterial color="#27333c" roughness={1}/></mesh>)}
 <mesh position={[.2,-side*.2,.1]}><sphereGeometry args={[.025,12,8]}/><meshBasicMaterial color="#9effff"/></mesh>
 </group></group>)}
 </group>;
}
function HeadphoneFallback(){return <div className="headphone-fallback"><strong>ORBIT / STUDIO</strong><span>Vista de producto no disponible en este dispositivo.</span></div>;}
export default function HeadphonesScene({motionAllowed=true,finish="Titanio"}:{motionAllowed?:boolean;finish?:string}){
 const [paused,setPaused]=useState(false);const {ref,running}=useSceneActivity(motionAllowed&&!paused);
 return <div ref={ref} className="headphone-showcase" role="group" aria-label="Auriculares tridimensionales con acabado metálico y almohadillas negras, vista de 360 grados">
 <div className="headphone-stage-rings" aria-hidden="true"/><span className="showcase-label">ORBIT / STUDIO SERIES</span>
 <div className="headphone-canvas" aria-hidden="true"><SceneBoundary fallback={<HeadphoneFallback/>}><Canvas dpr={[1,1.5]} camera={{position:[0,.55,5.8],fov:41}} frameloop={running?'always':'demand'} gl={{antialias:true,alpha:true,powerPreference:'low-power'}} fallback={<HeadphoneFallback/>}><StudioEnvironment/><ambientLight intensity={.7}/><spotLight position={[3,5,4]} intensity={70} angle={.55} penumbra={1}/><pointLight position={[-3,1,2]} color="#60eaff" intensity={18}/><pointLight position={[2,-1,-2]} color="#fff5df" intensity={13}/><Headphones running={running} finish={finish}/></Canvas></SceneBoundary></div>
 <div className="showcase-bottom"><span><i className="status-dot"/> VISTA 360°</span><button className="icon-button" aria-label={paused?'Reanudar rotación de auriculares':'Pausar rotación de auriculares'} aria-pressed={paused} onClick={()=>setPaused(p=>!p)}>{paused?<Play size={13}/>:<Pause size={13}/>}</button></div>
 </div>;
}

