import React, { useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export default function ThemeSlider({ dark, onChange, motion }) {
  const pointer = useRef(null);
  const [drag, setDrag] = useState(null);
  const [flash, setFlash] = useState(0);
  const target = dark ? 1 : 0;
  const progress = drag ?? target;

  function choose(next) {
    if (next === dark) return;
    if (motion) setFlash(i => i + 1);
    onChange(next);
  }
  function position(e) {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - left - width / 4) / (width / 2)));
  }
  function release(e, commit) {
    if (pointer.current?.id !== e.pointerId) return;
    const { moved, next } = pointer.current;
    pointer.current = null;
    setDrag(null);
    if (commit) choose(moved ? position(e) >= 0.5 : next);
  }
  return <button type="button" className="theme-slider" role="switch" aria-label="Ночная тема"
    aria-checked={dark} data-dark={dark} data-dragging={drag !== null}
    style={{'--theme-travel': `${100 * progress}%`}}
    onPointerDown={e=>{
      if (!e.isPrimary || e.button !== 0 || pointer.current) return;
      pointer.current = { id:e.pointerId, x:e.clientX, moved:false, next:position(e) >= 0.5 };
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      if (pointer.current?.id !== e.pointerId) return;
      if (Math.abs(e.clientX - pointer.current.x) >= 5) pointer.current.moved = true;
      if (pointer.current.moved) setDrag(position(e));
    }}
    onPointerUp={e=>release(e,true)}
    onPointerCancel={e=>release(e,false)}
    onLostPointerCapture={e=>release(e,false)}
    onClick={e=>{ if (e.detail === 0) choose(!dark); }}
    onKeyDown={e=>{
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
      e.preventDefault();
      choose(e.key === 'ArrowRight' || e.key === 'End');
    }}>
    <span className="theme-slider__choice theme-slider__choice--day" aria-hidden="true"><Sun /></span>
    <span className="theme-slider__choice theme-slider__choice--night" aria-hidden="true"><Moon /></span>
    <span className="theme-slider__lens" aria-hidden="true">
      <span className="theme-slider__sun"><Sun /></span>
      <span className="theme-slider__moon"><Moon /></span>
      {flash > 0 && <span className="theme-slider__eclipse" key={flash} />}
    </span>
  </button>;
}
