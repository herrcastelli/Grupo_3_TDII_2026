'use client';
import {useEffect,useRef,useState} from 'react';
import {createCinemaSound} from './cinemaSound';
const chapters=['Diseñar circuitos','Medir y comprender','Programar y controlar','Conectar el mundo','Crear nuevas conexiones'];
export default function EngineeringCinema({onFinish}:{onFinish:()=>void}){
  const host=useRef<HTMLDivElement>(null);
  const finish=useRef(onFinish);finish.current=onFinish;
  const progress=useRef<HTMLDivElement>(null);
  const [chapter,setChapter]=useState(0);
  const [ready,setReady]=useState(false);
  const [failed,setFailed]=useState(false);
  const [soundOn,setSoundOn]=useState(false);
  const [audioFailed,setAudioFailed]=useState(false);
  const audio=useRef<ReturnType<typeof createCinemaSound> | null>(null);
  const elapsed=useRef(0);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;audio.current?.stop();audio.current=null}},[]);
  function toggleSound(){
    if(audio.current){audio.current.stop();audio.current=null;setSoundOn(false);return}
    try{
      const track=createCinemaSound(13-elapsed.current);audio.current=track;
      track.resume.then(()=>{if(mounted.current&&audio.current===track){setSoundOn(true);setAudioFailed(false)}}).catch(()=>{track.stop();if(mounted.current){audio.current=null;setAudioFailed(true);setSoundOn(false)}});
    }catch{setAudioFailed(true)}
  }
  useEffect(()=>{
    let disposed=false,cleanup=()=>{},timer:ReturnType<typeof setTimeout>;
    timer=setTimeout(()=>finish.current(),8000);
    Promise.all([import('three'),import('./engineeringWorld')]).then(([T,{createEngineeringWorld}])=>{
      if(disposed||!host.current)return;
      let renderer:InstanceType<typeof T.WebGLRenderer>;
      try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})}catch{setFailed(true);clearTimeout(timer);timer=setTimeout(()=>finish.current(),1500);return}
      renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.25:1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
      host.current.appendChild(renderer.domElement);
      cleanup=()=>{renderer.dispose();renderer.domElement.remove()};
      const world=createEngineeringWorld(renderer);
      const resize=()=>{if(!host.current)return;const {clientWidth:w,clientHeight:h}=host.current;renderer.setSize(w,h);world.camera.aspect=w/h;world.camera.updateProjectionMatrix()};resize();const observer=new ResizeObserver(resize);observer.observe(host.current);
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      world.update(0,world.camera.aspect);renderer.render(world.scene,world.camera);setReady(true);
      const started=performance.now();let current=-1;clearTimeout(timer);timer=setTimeout(()=>finish.current(),13000);
      renderer.setAnimationLoop(()=>{const t=reduced?0:Math.min((performance.now()-started)/1000,13);elapsed.current=t;const stage=world.update(t,world.camera.aspect);const boundary=t%2.6;const fade=reduced?1:Math.min(1,boundary/.18,(2.6-boundary)/.18);renderer.domElement.style.opacity=String(fade);if(stage!==current){current=stage;setChapter(stage)}if(progress.current)progress.current.style.transform=`scaleX(${t/13})`;renderer.render(world.scene,world.camera);if(reduced)renderer.setAnimationLoop(null)});
      cleanup=()=>{clearTimeout(timer);observer.disconnect();renderer.setAnimationLoop(null);world.dispose();renderer.dispose();renderer.domElement.remove()};
    }).catch(()=>{if(!disposed){cleanup();setFailed(true);clearTimeout(timer);timer=setTimeout(()=>finish.current(),1500)}});
    return()=>{disposed=true;clearTimeout(timer);cleanup()};
  },[]);
  return <div className={`engineering-cinema ${ready?'cinema-ready':''}`}><div ref={host} className="cinema-canvas" aria-hidden="true"/><div className="cinema-shade"/><div className="cinema-brand">NEXUS <span>INGENIERÍA ELECTRÓNICA</span></div><div className="cinema-caption"><small>DEL CIRCUITO AL UNIVERSO / 0{chapter+1}</small><h2 id="intro-title">{failed?'Tu universo está listo':ready?chapters[chapter]:'Preparando el laboratorio'}</h2><p>Diseño · Medición · Sistemas embebidos · Control · Telecomunicaciones</p></div><div className="cinema-audio"><button disabled={!ready} aria-pressed={soundOn} onClick={toggleSound}>{soundOn?'Silenciar música':'Activar música'}</button>{audioFailed&&<span role="status">Audio no disponible</span>}</div><button className="cinema-skip" onClick={()=>finish.current()}>Saltar secuencia</button><div ref={progress} className="cinema-progress" aria-hidden="true"/></div>;
}


