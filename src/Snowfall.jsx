import React, { useEffect, useRef } from 'react';

const TAU = Math.PI * 2;
const wrap = (v, size) => ((v % size) + size) % size;
function smooth(a,b,value) {
  const x = Math.max(0, Math.min(1, (value-a)/(b-a)));
  return x*x*(3-2*x);
}

function sprite(kind, radius, angle, light) {
  const bitmap = document.createElement('canvas');
  const radius2 = radius*2;
  const c = Math.ceil(radius2+12);
  bitmap.width = bitmap.height = c*2+1;
  const ctx = bitmap.getContext('2d');
  // Daylight gets a tiny lavender shadow. At night, use a cold rim light.
  ctx.shadowColor = light ? '#48437185' : '#badcff74';
  ctx.shadowBlur = kind==='soft' ? 5 : 2.3;
  ctx.shadowOffsetY = light ? 1 : 0;
  ctx.fillStyle = ctx.strokeStyle = light ? '#fcfeff' : '#effaff';
  if(kind==='flake') {
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for(let arm=0;arm<6;arm++) {
      const a = angle+arm*TAU/6, x=Math.cos(a), y=Math.sin(a);
      const point = (r,b=0) => [c+radius2*(x*r-y*b),c+radius2*(y*r+x*b)];
      ctx.moveTo(c,c); ctx.lineTo(...point(1));
      for(const side of [-1,1]) {
        ctx.moveTo(...point(.49)); ctx.lineTo(...point(.72,side*.18));
        if(radius>6) { ctx.moveTo(...point(.72)); ctx.lineTo(...point(.88,side*.14)); }
      }
    }
    ctx.stroke();
  } else {
    if(kind==='soft') {
      ctx.shadowBlur=0;
      const gradient=ctx.createRadialGradient(c,c,radius2*.15,c,c,radius2+4);
      gradient.addColorStop(0,light ? '#ffffffb0' : '#cbe8ffad');
      gradient.addColorStop(1,'#ffffff00');
      ctx.fillStyle=gradient;
    }
    ctx.beginPath(); ctx.arc(c,c,radius2+(kind==='soft'?4:0),0,TAU); ctx.fill();
  }
  return bitmap;
}

function particles() {
  let seed=310;
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const between=(a,b)=>a+(b-a)*r();
  return Array.from({length:123},(_,i)=>{
    const kind=i<108?'dot':i<119?'flake':'soft';
    const depth=i<77?0:i<108?1:i<119?2:3;
    const radius=[()=>between(.8,2.1),()=>between(2.1,4.2),()=>between(4.5,8),()=>between(3.1,6.1)][depth]();
    const speed=[()=>between(29,55),()=>between(52,86),()=>between(62,95),()=>between(91,114)][depth]();
    const extent=[485,720,685,720][depth], angle=r()*TAU;
    return {
      startX:r(), startY:r(), speed, extent, angle, drift:between(22,52), swing:between(9,24), wave:between(.8,1.5),
      opacity:depth===0?between(.52,.92):depth===3?.68:between(.68,1),
      night:sprite(kind,radius,angle,false), day:sprite(kind,radius,angle,true),
    };
  });
}

export default function Snowfall({theme}) {
  const canvas=useRef(null);
  const daytime=useRef(theme==='light');
  daytime.current=theme==='light';
  useEffect(()=>{
    const node=canvas.current;
    const ctx=node.getContext('2d',{alpha:true});
    if(!ctx) return;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0, last=0, elapsed=0, light=Number(daytime.current);
    let width=0, height=0, flakes;
    let active=false;
    // At most 30 draws a second. Pause rather than catch up after backgrounding.
    function draw(now) {
      frame=0;
      if(!active) return;
      if(last===0 || now-last>=32) {
        const step=last===0?0:Math.min(.07,(now-last)/1000);
        elapsed+=step; last=now;
        if(!flakes) flakes=particles();
        const desired=Number(daytime.current);
        light+=(desired-light)*(1-Math.exp(-step*8));
        if(Math.abs(desired-light)<.015) light=desired;
        ctx.clearRect(0,0,width,height);
        const scaleY=height/844;
        const field=Math.min(880,width);
        const edge=(width-field)/2;
        for(const p of flakes) {
          const y=wrap(p.startY*(p.extent*scaleY+30)+p.speed*elapsed,p.extent*scaleY+30)-30;
          const x=wrap(p.startX*(field+68)-p.drift*elapsed+Math.sin(elapsed*p.wave+p.angle)*p.swing,field+68)-34;
          const side=1-smooth(18,76,Math.min(x,field-x));
          const depth=Math.max(.27+.73*(1-smooth(211*scaleY,342*scaleY,y)),.69*side);
          const headline=smooth(field*.13,field*.23,x)*(1-smooth(field*.77,field*.88,x))*smooth(119*scaleY,149*scaleY,y)*(1-smooth(229*scaleY,260*scaleY,y));
          const alpha=depth*smooth(-16,7,y)*(1-smooth(707*scaleY,745*scaleY,y))*(1-smooth(p.extent*scaleY-27,p.extent*scaleY,y))*(1-.37*headline)*p.opacity;
          if(alpha<.055) continue;
          const paint=(image,weight)=>{
            ctx.globalAlpha=Math.min(1,alpha*weight);
            ctx.drawImage(image,edge+x-image.width/4,y-image.height/4,image.width/2,image.height/2);
          };
          if(light<1) paint(p.night,1-light);
          if(light>0) paint(p.day,light);
        }
        ctx.globalAlpha=1;
      }
      frame=requestAnimationFrame(draw);
    }
    function sync() {
      const shouldRun=!reduce.matches && !document.hidden && width>0 && height>0;
      if(shouldRun===active) return;
      active=shouldRun;
      if(active) { last=0; frame=requestAnimationFrame(draw); }
      else { cancelAnimationFrame(frame); frame=0; ctx.clearRect(0,0,width,height); }
    }
    function resize() {
      width=node.clientWidth; height=node.clientHeight;
      if(width && height) {
        const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(3000000/(width*height)));
        node.width=Math.round(width*scale); node.height=Math.round(height*scale);
        ctx.setTransform(scale,0,0,scale,0,0);
      }
      sync();
    }
    const observer=new ResizeObserver(resize);
    observer.observe(node);
    resize();
    document.addEventListener('visibilitychange',sync);
    reduce.addEventListener('change',sync);
    return ()=>{
      active=false; cancelAnimationFrame(frame); observer.disconnect();
      document.removeEventListener('visibilitychange',sync);
      reduce.removeEventListener('change',sync);
    };
  },[]);
  return <canvas ref={canvas} className="backstage-snow" aria-hidden="true"/>;
}
