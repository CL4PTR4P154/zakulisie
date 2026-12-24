import React, { useEffect, useRef, useState } from 'react';
import { shouldShowFestiveFlyby } from './festive-chance.mjs';
import './festive-flyby.css';

function Sleigh() {
  return <svg viewBox="0 0 42 25" shapeRendering="crispEdges">
    <path fill="#25304e" d="M1 22h3v-4h3v-6h2V8h2V6h6v2h3V5h2V3h3V1h5v2h2v7h-3v3h8v-2h3v5h-2v4h-3v2h5v2H1z"/>
    <path fill="#2b8a68" d="M9 10h3V8h5v2h3v6H8v-4h1z"/>
    <path fill="#60d9a1" d="M12 9h4v2h-4zm-2 3h3v3h-3z"/>
    <path fill="#b9f1af" d="M16 8h3v2h-3z"/>
    <path fill="#b82b4e" d="M23 5h3V2h4v2h1v3h-8zm-3 6h6v2h4v4H19v-5h1z"/>
    <path fill="#ff6883" d="M26 3h3v2h-3zm-4 9h3v3h-3z"/>
    <path fill="#fff3eb" d="M22 7h9v2h-9zm8-5h3v3h-3zm-5 9h7v2h-2v2h-4v-2h-1zm-6 4h3v2h-3z"/>
    <path fill="#ffd1a5" d="M25 9h6v2h-6z"/>
    <path fill="#5a304d" d="M29 9h1v1h-1z"/>
    <path fill="#ec4763" d="M6 15h28v-2h4v3h-2v3h-4v2H11v-2H8v-2H6z"/>
    <path fill="#ffbb74" d="M7 15h27v-1h4v2h-4v1H7zm5 5h18v2h-3v1h-3v-1h-9v1h-3zm-8 3h32v-2h2v3H4z"/>
    <path fill="#fff3a7" d="M5 23h26v1H5z"/>
  </svg>;
}

function Gift() {
  return <svg viewBox="0 0 13 13" shapeRendering="crispEdges">
    <path fill="var(--gift-wrap,#f15b7c)" d="M1 5h11v7H1zM0 4h13v3H0z"/>
    <path fill="#ffd48a" d="M3 1h2v1h1v2h1V2h1V1h2v3H7v8H6V4H3z"/>
    <path fill="#fff3c9" d="M0 5h13v1H0z"/>
    <path fill="#57375760" d="M1 11h11v1H1z"/>
  </svg>;
}

export default function FestiveFlyby({enabled}) {
  const tried = useRef(false);
  const [playing,setPlaying]=useState(false);
  useEffect(()=>{
    // Once per app launch, even if the user switches tabs or toggles snow again.
    if(!enabled) {setPlaying(false);return;}
    if(tried.current) return;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let startTimer, stopTimer;
    const schedule=()=>{
      clearTimeout(startTimer);
      if(tried.current || reduce.matches || document.hidden) return;
      startTimer=setTimeout(()=>{
        tried.current=true;
        if(!shouldShowFestiveFlyby(Math.random())) return;
        setPlaying(true);
        stopTimer=setTimeout(()=>setPlaying(false),4900);
      },1400);
    };
    const sync=()=>{
      if(document.hidden || reduce.matches) {
        clearTimeout(startTimer);
        clearTimeout(stopTimer);
        setPlaying(false);
      } else schedule();
    };
    document.addEventListener('visibilitychange',sync);
    reduce.addEventListener('change',sync);
    schedule();
    return ()=>{
      clearTimeout(startTimer);
      clearTimeout(stopTimer);
      document.removeEventListener('visibilitychange',sync);
      reduce.removeEventListener('change',sync);
    };
  },[enabled]);
  if(!enabled || !playing) return null;
  return <div className="festive-flyby" aria-hidden="true">
    <div className="festive-sleigh-track"><div className="festive-sleigh">
      <Sleigh/><div className="festive-trail">{Array.from({length:10},(_,i)=><i key={i} style={{'--spark':i,'--drift':`${((i*11)%23)-11}px`}}/>)}</div>
    </div></div>
    {[[26,1000,68],[49,1700,74],[72,2410,63]].map(([x,delay,y],i)=><div className="festive-gift" key={x}
      style={{'--gift-x':`${x}%`,'--gift-delay':`${delay}ms`,'--gift-y':`${y}px`,'--gift-wrap':['#f15b7c','#6dd9af','#c28afb'][i]}}><Gift/></div>)}
  </div>;
}
