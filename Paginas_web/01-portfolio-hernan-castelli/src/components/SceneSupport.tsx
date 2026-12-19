import { Component, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
export class SceneBoundary extends Component<{children:ReactNode;fallback?:ReactNode},{failed:boolean}> {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?this.props.fallback??<div className="core-fallback" aria-hidden="true">HC</div>:this.props.children;}
}
export function StudioEnvironment(){
 const {gl,scene}=useThree();
 useEffect(()=>{const generator=new PMREMGenerator(gl);const room=new RoomEnvironment();const target=generator.fromScene(room,.04);const old=scene.environment;scene.environment=target.texture;return()=>{scene.environment=old;target.dispose();room.dispose();generator.dispose();};},[gl,scene]);
 return null;
}
export function useSceneActivity(allowed=true){
 const ref=useRef<HTMLDivElement>(null);
 const [visible,setVisible]=useState(false),[pageVisible,setPageVisible]=useState(!document.hidden),[reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)');const reduce=()=>setReduced(media.matches);const page=()=>setPageVisible(!document.hidden);media.addEventListener('change',reduce);document.addEventListener('visibilitychange',page);const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:'60px'});if(ref.current)observer.observe(ref.current);return()=>{observer.disconnect();media.removeEventListener('change',reduce);document.removeEventListener('visibilitychange',page);};},[]);
 return {ref,running:allowed&&visible&&pageVisible&&!reduced};
}
