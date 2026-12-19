'use client';

import {useEffect,useRef,useState} from 'react';
import {Scope,Nexus} from './LabTools';
import EngineeringCinema from './EngineeringCinema';

const categories=['Circuitos','Sistemas digitales','Microcontroladores','PCB','Programación','Telecomunicaciones'];

function OrbitScene({paused,energized,pulse}:{paused:boolean;energized:boolean;pulse:number}){
  const tilt=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(paused&&tilt.current)tilt.current.style.transform=''},[paused]);
  return <div className="orbital-space" role="img" aria-label="Núcleo holográfico rodeado de anillos orbitales y partículas luminosas"
    onPointerMove={e=>{
      if(paused||!matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches)return;
      const rect=e.currentTarget.getBoundingClientRect();
      if(tilt.current)tilt.current.style.transform=`rotateX(${Math.max(-8,Math.min(8,-(e.clientY-rect.top-rect.height/2)/45))}deg) rotateY(${Math.max(-10,Math.min(10,(e.clientX-rect.left-rect.width/2)/45))}deg)`;
    }} onPointerLeave={()=>{if(tilt.current)tilt.current.style.transform=''}}>
    <div className="orbital-atmosphere" aria-hidden="true"><i/><i/></div>
    <div className="orbit-stars" aria-hidden="true">{Array.from({length:24},(_,i)=><i key={i} style={{left:`${(i*37+7)%100}%`,top:`${(i*23+11)%100}%`,animationDelay:`${-(i%7)}s`,animationDuration:`${5+i%5}s`}}/>)}</div>
    <div className="orbit-depth">
      <div ref={tilt} className={`orbital-assembly ${energized?'':'unpowered'}`}>
        <div className="orbit-ring ring-a"/><div className="orbit-ring ring-b"/><div className="orbit-ring ring-c"/>
        <div className="orbit-orbitals" aria-hidden="true"><div/><div/></div>
        <div className="orbital-core"><div className="orbital-core-inner"/><div className="core-sweep"/></div>
        <div className="orbit-satellites" aria-hidden="true">{Array.from({length:6},(_,i)=><span key={i} style={{transform:`rotate(${i*60}deg) translateX(210px)`}}/>)}</div>
        {pulse>0&&energized&&<div key={pulse} className="activation-pulse" aria-hidden="true"/>}
      </div>
    </div>
    <div className="orbital-vignette" aria-hidden="true"/>
  </div>;
}

export default function OrbitExperience(){
  const [paused,setPaused]=useState(false);
  const [energized,setEnergized]=useState(true);
  const [pulse,setPulse]=useState(0);
  const [active,setActive]=useState(categories[0]);
  const [intro,setIntro]=useState(false);
  const [inView,setInView]=useState(true);
  const root=useRef<HTMLDivElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const introTrigger=useRef<HTMLElement | null>(null);
  useEffect(()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)setIntro(true)},[]);
  useEffect(()=>{
    const reveals=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add('revealed');reveals.unobserve(entry.target)}
    }),{threshold:.12});
    root.current?.querySelectorAll('.reveal').forEach(el=>reveals.observe(el));
    const scene=new IntersectionObserver(entries=>setInView(entries[0]?.isIntersecting??true),{threshold:0});
    const hero=root.current?.querySelector('.orbit-hero');if(hero)scene.observe(hero);
    return()=>{reveals.disconnect();scene.disconnect()};
  },[]);
  useEffect(()=>{if(intro)dialog.current?.showModal();else dialog.current?.close()},[intro]);
  function openIntro(){introTrigger.current=document.activeElement as HTMLElement;setIntro(true)}
  function finishIntro(){dialog.current?.close();setIntro(false);sessionStorage.setItem('nexus-intro','seen');introTrigger.current?.focus({preventScroll:true})}
  function switchPower(){setEnergized(value=>!value);if(!energized)setPulse(value=>value+1)}
  return <div ref={root} className={`orbit-page p-world orbit ${paused||intro?'p-paused':''} ${!inView?'scene-resting':''}`} id="inicio">
    <a className="p-skip" href="#main">Saltar al contenido</a>
    <header className="p-nav">
      <a className="p-logo" href="#inicio">NEXUS<span>HERNÁN CASTELLI</span></a>
      <nav aria-label="Navegación principal"><a href="#proyectos">Proyectos</a><a href="#laboratorio">Laboratorio</a><a href="#sobre-mi">Sobre mí</a><a href="#contacto">Contacto</a>
      <button aria-pressed={paused} onClick={()=>setPaused(!paused)}>{paused?'Activar movimiento':'Pausar movimiento'}</button></nav>
    </header>
    <main id="main">
      <section className="orbit-hero" aria-label="Presentación">
        <OrbitScene paused={paused} energized={energized} pulse={pulse}/>
        <div className="orbit-title"><h1>HERNÁN<br/><span>CASTELLI</span></h1><p>La curiosidad es el origen<br/>de todas las conexiones.</p>
          <div className="orbit-actions"><a className="p-cta" href="#proyectos">Explorar mi universo</a><button className="orbit-intro-button" onClick={openIntro}>Iniciar secuencia</button></div>
        </div>
        <div className="orbit-power-controls"><span role="status">{energized?'Núcleo activo':'Núcleo en reposo'}</span><button className="orbit-power" aria-pressed={energized} onClick={switchPower}>{energized?'Desenergizar núcleo':'Energizar núcleo'}</button></div>
      </section>
      <div className="signal-bridge" aria-hidden="true"><div className="bridge-track"/><i/><i/><i/></div>
      <section id="proyectos" className="orbit-explore reveal">
        <div><h2>Una idea.<br/>Infinitas conexiones.</h2><p>Electrónica, programación y experimentación en un laboratorio que sigue creciendo.</p></div>
        <div className="orbit-paths" aria-hidden="true"><i/><i/><i/><span>NEXUS</span><div className="connection-satellite"/></div>
        <div className="p-categories"><div role="group" aria-label="Categorías de proyectos">{categories.map(category=><button key={category} aria-pressed={active===category} onClick={()=>setActive(category)}>{category}</button>)}</div>
          <div key={active} className="orbit-project-status" role="status"><h3>{active}</h3><p>Aún no hay proyectos publicados en esta categoría.</p><small>Los trabajos reales aparecerán con sus diagramas, documentación y código.</small></div>
        </div>
      </section>
      <section id="laboratorio" className="orbit-lab reveal"><div className="orbit-lab-heading"><h2>De la intuición<br/>a la señal.</h2><p>Experimenta con frecuencia, amplitud y forma de onda en un osciloscopio virtual.</p></div>
        <div className="orbit-scope-frame"><Scope/><div className="scope-scan" aria-hidden="true"/></div>
      </section>
      <section id="sobre-mi" className="p-author reveal"><h2>Detrás de<br/>las conexiones.</h2><div><h3>Hernán Castelli</h3><p>Estudiante de ingeniería electrónica.</p><p>La biografía, universidad, experiencia, fotografía y CV se incorporarán cuando estén disponibles.</p><a href="#contacto">Conectar con el laboratorio</a></div><div className="author-orbit" aria-hidden="true"><i/><i/></div></section>
      <section id="contacto" className="orbit-contact reveal"><div className="contact-beacon" aria-hidden="true"><i/><i/><span/></div><h2>La próxima conexión<br/>puede empezar contigo.</h2><p>Los medios de contacto están pendientes de configuración.</p></section>
    </main>
    <footer className="p-footer"><a href="#inicio">NEXUS</a><span>Laboratorio digital de Hernán Castelli</span><button onClick={openIntro}>Reproducir secuencia</button></footer>
    <Nexus/>
    <dialog ref={dialog} className="cinema-dialog" aria-labelledby="intro-title" onCancel={finishIntro}>
      {intro&&<EngineeringCinema onFinish={finishIntro}/>}
    </dialog>
  </div>;
}




