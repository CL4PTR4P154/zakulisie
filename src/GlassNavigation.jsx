import React, { useEffect, useState } from 'react';
import { GlassLens } from './vendor/liquid-glass/glass-lens';
import { getGlassEngine } from './vendor/liquid-glass/engine';

export function useReferenceGlass(enabled) {
  const [available,setAvailable] = useState(false);
  useEffect(()=>{
    if (!enabled) return;
    try { setAvailable(Boolean(getGlassEngine())); }
    catch { setAvailable(false); }
  },[enabled]);
  return enabled && available;
}

// Keep failures in the optional renderer from affecting the tabs or the app.
export class OpticsBoundary extends React.Component {
  state={failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  componentDidCatch() { this.props.onFailure?.(); }
  render() { return this.state.failed ? this.props.fallback??null : this.props.children; }
}

function moveFocus(e,length,index,select) {
  const forward='ArrowRight',back='ArrowLeft';
  if (![forward,back,'Home','End'].includes(e.key)) return;
  e.preventDefault();
  const next=e.key==='Home'?0:e.key==='End'?length-1:(index+(e.key===forward?1:length-1))%length;
  e.currentTarget.querySelectorAll('[data-nav-option]')[next]?.focus();
  if (select) select(next);
}

export function ReferenceTabs({items, active, onSelect}) {
  return <div className="reference-dock" role="tablist" aria-label="Основные разделы" aria-orientation="horizontal"
    data-glass-host onKeyDown={e=>moveFocus(e,items.length,active,onSelect)}>
    <GlassLens value={active} orientation="horizontal"/>
    {items.map(({label,icon},i)=><button type="button" className="reference-tab" role="tab"
      key={label} aria-selected={i===active} tabIndex={i===active?0:-1}
      data-nav-option aria-label={label} onClick={()=>onSelect(i)}>
      {i===active && <span data-glass-highlight aria-hidden="true"/>}
      <span className="reference-tab-icon" aria-hidden="true">{icon}</span><span className="reference-tab-label">{label}</span>
    </button>)}
  </div>;
}
