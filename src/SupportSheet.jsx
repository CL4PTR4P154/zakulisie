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

  useEffect(()=>{
    const node=dialog.current;
    if(open && !node.open) {
      opener.current=document.activeElement;
      node.style.removeProperty('--support-dismiss-transform');
      node.style.removeProperty('--support-dismiss-dim');
      node.showModal();
      title.current?.focus({preventScroll:true});
    }
    if(!open && node.open) node.close();
    if(!open) setClosing(false);
  },[open]);
  useEffect(()=>()=>clearTimeout(closeTimer.current),[]);

  function finish() {
    clearTimeout(closeTimer.current);
    dialog.current?.close();
    setClosing(false);
    onClose();
    opener.current?.focus({preventScroll:true});
  }
  function dismiss() {
    if(closing) return;
    if(!motion || matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
    // A quick dismissal continues from the currently visible position.
    const node=dialog.current;
    if(node) {
      node.style.setProperty('--support-dismiss-transform',getComputedStyle(node).transform);
      node.style.setProperty('--support-dismiss-dim',getComputedStyle(node,'::backdrop').opacity || '1');
    }
    setClosing(true);
    closeTimer.current=setTimeout(finish,230);
  }

  return <dialog id="support-sheet" className="support-dialog" ref={dialog} aria-labelledby="support-title" aria-describedby="support-description" data-closing={closing?'true':undefined}
    onCancel={e=>{e.preventDefault();dismiss();}}
    onClick={e=>{if(e.target===e.currentTarget)dismiss();}}>
    <div className="support-panel">
      <div className="support-grabber" aria-hidden="true"/>
      <button type="button" className="support-close" aria-label="Закрыть окно поддержки" onClick={dismiss}><X size={21}/></button>
      <span className="support-symbol" aria-hidden="true"><Coffee size={34}/></span>
      <h2 id="support-title" ref={title} tabIndex={-1}>Поддержать разработку</h2>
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
