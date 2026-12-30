import React, { useEffect, useRef, useState } from 'react';
import './app-update-toast.css';

function UpdateIcon() {
  return <span className="app-update-icon" aria-hidden="true">
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 6a12 12 0 1 1-9-2.1M9 1.5l4.8 2.4L10 8M16 11v12m-5-5 5 5 5-5"/>
    </svg>
  </span>;
}

export default function AppUpdateToast({worker,eligible,onActivate,activating}) {
  const [details,setDetails] = useState(null);
  const [visible,setVisible] = useState(false);
  const seen = useRef(null);
  const shown = useRef(false);
  const [focused,setFocused] = useState(false);
  // Query the actual installed waiting worker, not a mutable network manifest.
  useEffect(()=>{
    setDetails(null);
    setVisible(false); shown.current=false; seen.current=worker;
    if(!worker) return;
    const channel=new MessageChannel();
    const timeout=setTimeout(()=>channel.port1.close(),1800);
    channel.port1.onmessage=({data})=>{
      if(seen.current!==worker || typeof data?.version!=='string' || !/^\d+\.\d+(?:\.\d+)?$/.test(data.version)) return;
      clearTimeout(timeout);
      setDetails({worker,version:data.version});
      channel.port1.close();
    };
    try {worker.postMessage('GET_UPDATE_VERSION',[channel.port2]);} catch {}
    return()=>{clearTimeout(timeout);channel.port1.close();};
  },[worker]);

  useEffect(()=>{
    if(!worker || !eligible) {setVisible(false);return;}
    if(shown.current) return;
    // Allow version metadata and the waiting-worker banner to arrive together.
    const timer=setTimeout(()=>{shown.current=true;setVisible(true);},320);
    return()=>clearTimeout(timer);
  },[worker,eligible]);

  useEffect(()=>{
    if(!visible || focused || activating) return;
    const timer=setTimeout(()=>setVisible(false),8000);
    return()=>clearTimeout(timer);
  },[visible,focused,activating]);

  if(!worker) return null;
  const version=details?.worker===worker ? details.version : null;
  const active=visible && eligible;
  return <aside className="app-update-toast" data-visible={active} data-eligible={eligible}
    inert={!active || undefined} aria-hidden={!active} onFocus={()=>setFocused(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false);}}>
    <UpdateIcon/>
    <div className="app-update-copy" role="status" aria-atomic="true">
      <strong>Доступно обновление</strong>
      <span>{version ? 'Backstage '+version : 'Новая версия Backstage'}</span>
    </div>
    <button className="app-update-action" type="button" onClick={onActivate} disabled={activating}>{activating?'Обновляем…':'Обновить'}</button>
  </aside>;
}
