/** Original ambient synthesis. Created only in a user click; no external audio assets. */
export function createCinemaSound(seconds:number){
  const context=new AudioContext();
  const master=context.createGain();master.gain.value=0;
  const limiter=context.createDynamicsCompressor();limiter.threshold.value=-16;limiter.ratio.value=4;
  master.connect(limiter);limiter.connect(context.destination);
  const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1500;filter.Q.value=.35;filter.connect(master);
  const delay=context.createDelay(1);delay.delayTime.value=.4167;
  const echo=context.createGain();echo.gain.value=.2;filter.connect(delay);delay.connect(echo);echo.connect(delay);echo.connect(master);
  const sources:OscillatorNode[]=[];
  const start=context.currentTime;
  const duration=Math.max(.3,seconds);
  master.gain.setValueAtTime(0,start);master.gain.linearRampToValueAtTime(.22,start+.4);
  master.gain.setValueAtTime(.22,start+Math.max(.4,duration-.7));master.gain.linearRampToValueAtTime(0,start+duration);
  const chords=[[130.81,155.56,196],[103.83,130.81,155.56],[116.54,146.83,174.61]];
  chords.forEach((chord,index)=>{
    const at=index*duration/3;const length=duration/3;
    chord.forEach((frequency,n)=>{
      const oscillator=context.createOscillator();oscillator.type='triangle';oscillator.frequency.value=frequency;oscillator.detune.value=(n-1)*4;
      const gain=context.createGain();gain.gain.setValueAtTime(0,start+at);gain.gain.linearRampToValueAtTime(.12,start+at+.45);gain.gain.setValueAtTime(.12,start+at+Math.max(.45,length-.6));gain.gain.linearRampToValueAtTime(0,start+at+length+.1);
      oscillator.connect(gain);gain.connect(filter);oscillator.start(start+at);oscillator.stop(start+at+length+.2);sources.push(oscillator);
    });
  });
  const notes=[261.63,392,311.13,523.25,392,311.13];
  for(let i=0;i*.4167<duration-.25;i++){
    const at=start+i*.4167;const oscillator=context.createOscillator();oscillator.type='sine';oscillator.frequency.value=notes[i%notes.length];const gain=context.createGain();gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.16,at+.018);gain.gain.exponentialRampToValueAtTime(.0001,at+.38);oscillator.connect(gain);gain.connect(filter);oscillator.start(at);oscillator.stop(at+.4);sources.push(oscillator);
  }
  let closed=false;
  const resume=context.resume();
  function stop(){if(closed)return;closed=true;const now=context.currentTime;master.gain.cancelScheduledValues(now);master.gain.setTargetAtTime(0,now,.035);setTimeout(()=>{sources.forEach(source=>{try{source.stop()}catch{}});void context.close().catch(()=>{})},150)}
  return {resume,stop};
}
