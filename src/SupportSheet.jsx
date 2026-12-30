import React, { useEffect, useRef, useState } from 'react';
import { Coffee, Heart, X } from 'lucide-react';
import './support-sheet.css';

const supportUrl = 'https://pay.cloudtips.ru/p/d34f71b7';

export function SupportButton({ onClick }) {
  return <button type="button" className="support-trigger" aria-haspopup="dialog" aria-controls="support-sheet" onClick={onClick}>
    <Coffee size={18} aria-hidden="true"/><span>Поддержать</span>
  </button>;
}

export function AboutSupportButton({ onClick }) {
  return <div className="about-support">
    <button type="button" className="about-support-button" aria-haspopup="dialog" aria-controls="support-sheet" onClick={onClick}>
      <Heart size={21} aria-hidden="true"/><span>Поддержать проект</span><Heart className="about-support-heart" size={14} fill="currentColor" aria-hidden="true"/>
    </button>
    <p>Независимая разработка держится на вашей поддержке</p>
  </div>;
}

export default function SupportSheet({ open, onClose, online, motion }) {
  const dialog = useRef(null);
  const title = useRef(null);
  const [closing,setClosing] = useState(false);
  const closeTimer = useRef(null);
  const opener = useRef(null);
  const gesture = useRef(null);
  const settleTimer = useRef(null);

  useEffect(()=>{
    const node=dialog.current;
    if(open && !node.open) {
      opener.current=document.activeElement;
      node.style.removeProperty('--support-dismiss-transform');
      node.style.removeProperty('--support-dismiss-dim');
      node.style.removeProperty('--support-dismiss-duration');
      node.style.removeProperty('--support-drag-y');
      node.style.removeProperty('--support-drag-dim');
      delete node.dataset.gesture;
      node.showModal();
      title.current?.focus({preventScroll:true});
    }
    if(!open && node.open) node.close();
    if(!open) setClosing(false);
  },[open]);
  useEffect(()=>()=>{ clearTimeout(closeTimer.current); clearTimeout(settleTimer.current); },[]);

  function finish() {
    clearTimeout(closeTimer.current);
    clearTimeout(settleTimer.current);
    closeTimer.current=null;
    settleTimer.current=null;
    gesture.current=null;
    dialog.current?.close();
    setClosing(false);
    onClose();
    opener.current?.focus({preventScroll:true});
  }
  function animated() {
    return motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function dismiss(duration=230) {
    if(closing || closeTimer.current!==null) return;
    if(!animated()) { finish(); return; }
    const ms=typeof duration==='number' ? duration : 230;
    const node=dialog.current;
    clearTimeout(settleTimer.current);
    settleTimer.current=null;
    gesture.current=null;
    if(node) {
      // Continue from the visible position, even during entry or a drag.
      node.style.setProperty('--support-dismiss-transform',getComputedStyle(node).transform);
      node.style.setProperty('--support-dismiss-dim',getComputedStyle(node,'::backdrop').opacity || '1');
      node.style.setProperty('--support-dismiss-duration',ms+'ms');
      node.dataset.gesture='settled';
    }
    setClosing(true);
    closeTimer.current=setTimeout(finish,ms);
  }
  function setDragPosition(node,y,height) {
    node.style.setProperty('--support-drag-y',y+'px');
    node.style.setProperty('--support-drag-dim',String(Math.max(0,1-y/height)));
  }
  function captureGrabber(e) {
    if(closing || closeTimer.current!==null || !e.isPrimary || e.button!==0) return;
    // Leave the close button and other controls tappable.
    if(e.target.closest('button,a,input,select,textarea')) return;
    const node=dialog.current;
    if(!node?.open || gesture.current) return;
    clearTimeout(settleTimer.current);
    settleTimer.current=null;
    const height=node.offsetHeight;
    const matrix=new DOMMatrixReadOnly(getComputedStyle(node).transform);
    const start=Math.max(0,matrix.m42);
    const t=e.timeStamp;
    gesture.current={pointer:e.pointerId,startY:e.clientY,start,height,position:start,samples:[{y:e.clientY,t}]};
    setDragPosition(node,start,height);
    node.dataset.gesture='drag';
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function moveGrabber(e) {
    const g=gesture.current;
    if(!g || e.pointerId!==g.pointer) return;
    const t=e.timeStamp;
    g.position=Math.min(g.height,Math.max(0,g.start+e.clientY-g.startY));
    const prev=g.samples.at(-1);
    // Keep the most recent movement even when painting is slow.
    g.samples.push({y:e.clientY,t});
    g.samples=g.samples.filter(s=>t-s.t<=130 || s===prev).slice(-12);
    setDragPosition(dialog.current,g.position,g.height);
    e.preventDefault();
  }
  function releaseGrabber(e,cancelled=false) {
    const g=gesture.current;
    if(!g || e.pointerId!==g.pointer) return;
    const node=dialog.current;
    const t=e.timeStamp;
    if(!cancelled) {
      g.position=Math.min(g.height,Math.max(0,g.start+e.clientY-g.startY));
      setDragPosition(node,g.position,g.height);
    }
    const last=g.samples.at(-1);
    const previous=g.samples.at(-2);
    const first=g.samples.find(s=>last.t-s.t<=130);
    const recent=t-last.t<=140;
    const segment=previous ? (last.y-previous.y)/Math.max(8,last.t-previous.t) : 0;
    const average=first ? (last.y-first.y)/Math.max(16,last.t-first.t) : 0;
    const velocity=recent && segment>=0 ? Math.max(0,segment,average) : 0;
    const moved=g.position-g.start;
    const far=g.position>=g.height*.37 && moved>=18;
    const flick=moved>=18 && velocity>=.55;
    gesture.current=null;
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
    if(!cancelled && (far || flick)) {
      // Follow the finger 1:1, then use its velocity for the remaining travel.
      const remaining=Math.max(0,g.height-g.position);
      const duration=remaining<=2 ? 0 : flick ? Math.max(90,Math.min(220,remaining/Math.max(velocity,1.3))) : Math.max(140,Math.min(320,remaining/.8));
      dismiss(Math.round(duration));
      return;
    }
    if(!animated()) {
      node.dataset.gesture='settled';
      return;
    }
    node.dataset.gesture='return';
    settleTimer.current=setTimeout(()=>{
      if(node.dataset.gesture==='return')node.dataset.gesture='settled';
      settleTimer.current=null;
    },260);
  }

  return <dialog id="support-sheet" className="support-dialog" ref={dialog} aria-labelledby="support-title" aria-describedby="support-description" data-closing={closing?'true':undefined}
    onCancel={e=>{e.preventDefault();dismiss();}}
    onClick={e=>{if(e.target===e.currentTarget)dismiss();}}>
    <div className="support-panel">
      <div className="support-drag-header" onPointerDown={captureGrabber} onPointerMove={moveGrabber} onPointerUp={releaseGrabber} onPointerCancel={e=>releaseGrabber(e,true)} onLostPointerCapture={e=>releaseGrabber(e,true)}>
      <div className="support-grabber" aria-hidden="true"/>
      <button type="button" className="support-close" aria-label="Закрыть окно поддержки" onClick={()=>dismiss(560)}><X size={21}/></button>
      <span className="support-symbol" aria-hidden="true"><Coffee size={34}/></span>
      <h2 id="support-title" ref={title} tabIndex={-1}>Поддержать разработку</h2>
      </div>
      <div id="support-description">
        <p>Backstage остаётся бесплатным для всех.</p>
        <p>Если приложение помогает вам в работе, вы можете по желанию поддержать его развитие.</p>
      </div>
      {online
        ? <a className="support-pay" href={supportUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" onClick={dismiss}><Coffee size={21} aria-hidden="true"/>Угостить кофе</a>
        : <><button className="support-pay" type="button" disabled><Coffee size={21} aria-hidden="true"/>Угостить кофе</button><p className="support-offline" role="status">Для перевода нужен интернет.</p></>}
      <button type="button" className="support-later" onClick={dismiss}>Не сейчас</button>
    </div>
  </dialog>;
}
