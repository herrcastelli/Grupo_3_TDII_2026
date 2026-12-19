import { useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three';
import type { Group, Mesh } from 'three';
export type GravityPointer={x:number;y:number;active:boolean};
/** Bounded deformation, no physics package or React renders in the frame loop. */
export function GravityField({running,pointer}:{running:boolean;pointer:RefObject<GravityPointer>}){
 const root=useRef<Group>(null),hole=useRef<Group>(null),sphere=useRef<Mesh>(null),force=useRef(0),target=useRef(new Vector3());
 const data=useMemo(()=>{const shell=new IcosahedronGeometry(1.35,3);const base=new Float32Array(shell.attributes.position.array);const dust=new BufferGeometry();const points=new Float32Array(540*3);for(let i=0;i<540;i++){const a=i*2.399963;const r=1.7+(i%43)/25;points[i*3]=Math.cos(a)*r;points[i*3+1]=Math.sin(i*3.71)*2.25;points[i*3+2]=Math.sin(a)*r*.7;}dust.setAttribute('position',new Float32BufferAttribute(points.slice(),3));return {shell,base,dust,points};},[]);
 useFrame((state,delta)=>{
  if(!running)return;
  const dt=Math.min(delta,.04),blend=1-Math.exp(-dt*7);
  force.current+=((pointer.current.active?1:0)-force.current)*blend;
  const f=force.current;
  target.current.lerp(new Vector3(pointer.current.x*state.viewport.width*.46,pointer.current.y*state.viewport.height*.46,1.3),blend);
  const t=target.current;
  if(hole.current){hole.current.visible=f>.012;hole.current.position.copy(t);hole.current.scale.setScalar(.4+f*.6);hole.current.rotation.z+=dt*.65;}
  if(root.current){root.current.position.set(t.x*f*.13,.25+t.y*f*.1,0);root.current.rotation.y+=dt*.07*(1+f*2);root.current.rotation.z=Math.sin(state.clock.elapsedTime*.2)*.08;}
  if(sphere.current){sphere.current.scale.set(1+f*.16,1-f*.12,1-f*.08);}
  const shell=data.shell.attributes.position;
  for(let i=0;i<shell.count;i++){const k=i*3,x=data.base[k],y=data.base[k+1],z=data.base[k+2];const dx=t.x-x,dy=t.y-y,dz=t.z-z;const d2=dx*dx+dy*dy+dz*dz;const pull=f*.68/(1+d2*.45);shell.setXYZ(i,x+dx*pull-dy*pull*.18,y+dy*pull+dx*pull*.18,z+dz*pull);}
  shell.needsUpdate=true;
  const points=data.dust.attributes.position;
  for(let i=0;i<points.count;i++){const k=i*3,x=data.points[k],y=data.points[k+1],z=data.points[k+2];const dx=t.x-x,dy=t.y-y;const d2=dx*dx+dy*dy+(t.z-z)**2;const pull=f*.94/(1+d2*.08);const swirl=Math.sin(state.clock.elapsedTime*.8+i*.07)*.18*f;points.setXYZ(i,x+dx*pull-dy*swirl,y+dy*pull+dx*swirl,z+(t.z-z)*pull*.8);}
  points.needsUpdate=true;
 });
 return <><group ref={root}><mesh geometry={data.shell}><meshBasicMaterial color="#79f5ff" wireframe transparent opacity={.42}/></mesh><mesh ref={sphere}><sphereGeometry args={[.76,40,28]}/><meshPhysicalMaterial color="#05212b" metalness={1} roughness={.13} clearcoat={1} emissive="#1a9cad" emissiveIntensity={.12}/></mesh><mesh><sphereGeometry args={[.79,20,12]}/><meshBasicMaterial color="#70ecff" wireframe transparent opacity={.18}/></mesh></group>
 <points geometry={data.dust}><pointsMaterial color="#9bfaff" size={.019} transparent opacity={.75} depthWrite={false}/></points>
 <group ref={hole} visible={false}><mesh><sphereGeometry args={[.22,32,24]}/><meshBasicMaterial color="#000206"/></mesh><mesh><torusGeometry args={[.245,.012,12,80]}/><meshBasicMaterial color="#e3ffff"/></mesh><mesh rotation={[1.1,.15,0]}><torusGeometry args={[.39,.045,12,100]}/><meshBasicMaterial color="#42daef" transparent opacity={.9}/></mesh><mesh rotation={[1.1,.15,0]}><torusGeometry args={[.56,.006,6,90]}/><meshBasicMaterial color="#a8ffff" transparent opacity={.6}/></mesh></group></>;
}
