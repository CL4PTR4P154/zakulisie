import Snowfall from './Snowfall.jsx';
import FestiveFlyby from './FestiveFlyby.jsx';
import ThemeSlider from './ThemeSlider.jsx';
import InstallGuide from './InstallGuide.jsx';
import AppUpdateToast from './AppUpdateToast.jsx';
import SupportSheet, { AboutSupportButton, SupportButton } from './SupportSheet.jsx';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GlassNav, GlassSwitch, GlassSegmented, setGlassQuality } from '@zakisheriff/liquid-glass';
import '@zakisheriff/liquid-glass/styles.css';
import { Camera, Grid2X2, Settings as SettingsIcon, Palette, ArrowLeft, Info, Video, Link as LinkIcon, ExternalLink, Maximize2, X, RefreshCw, FileText, ShieldCheck, ChevronRight, WifiOff, SlidersHorizontal } from 'lucide-react';
import { loadSettings, saveSettings, validResource, initialTab } from './settings.mjs';
import './styles.css';
import './android-theme.css';
import './route-motion.css';
import { useStagePlan } from './use-stage-plan.js';
import { appViewportLayout } from './viewport.mjs';
import { OpticsBoundary, ReferenceTabs, useReferenceGlass } from './GlassNavigation.jsx';
const PdfPlan = React.lazy(() => import('./PdfPlan.jsx'));

const tabs = ['cameras','plan','settings'];
const titles = ['Камеры','План сцены','Настройки'];
const icons = [<Video />, <Grid2X2 />, <SettingsIcon />];
const navItems = titles.map((label, i) => ({label, icon: icons[i]}));
const StableGlassNav = React.memo(GlassNav);
const modeLabels = { empty:'Ссылка не добавлена', offline:'Ожидание сети', loading:'Открытие…', loaded:'Страница загружена', playing:'Видео воспроизводится', error:'Не удалось загрузить', waiting:'Ожидание ответа' };
const storage = { getItem:key=>window.localStorage.getItem(key), setItem:(key,value)=>window.localStorage.setItem(key,value) };
function IconButton({ label, children, ...props }) { return <button className="icon-button" aria-label={label} title={label} {...props}>{children}</button>; }
function ResourceLink({ href, children, className = 'text-link' }) { return <a className={className} href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{children}<ExternalLink size={16} aria-hidden="true" /></a>; }
function Toggle({checked,onChange,label,motion}) {
  if(motion) return <GlassSwitch checked={checked} onChange={onChange} aria-label={label} tint="var(--accent)" intensity={2}/>;
  return <label className="native-switch"><input type="checkbox" role="switch" aria-label={label} checked={checked} onChange={e=>onChange(e.target.checked)}/><span/></label>;
}

// Release a direct stream when its player goes away; removing the iframe
// below also removes the external player's browsing context.
function releaseVideoOnUnmount(video) {
  if (!video) return;
  return () => { video.pause(); video.removeAttribute('src'); video.load(); };
}

function MediaView({ id, title, source, online, mode = 'page', document = false, expanded, onExpand, onClose, onSettings }) {
  const [revision,setRevision] = useState(0);
  const [status,setStatus] = useState(source ? (online ? 'loading' : 'offline') : 'empty');
  const close = useRef(null);
  const activeBefore = useRef(null);
  useEffect(() => {
    const next = source ? (online ? 'loading' : 'offline') : 'empty'; setStatus(next);
    if (!source || !online) return;
    const timeout = setTimeout(() => { setStatus(s => s === 'loading' ? 'waiting' : s); },20000);
    return () => clearTimeout(timeout);
  },[source,revision,online]);
  useEffect(() => {
    if (!expanded) return;
    activeBefore.current = window.document.activeElement;
    close.current?.focus();
    const escape = e => { if(e.key === 'Escape') onClose(); };
    window.addEventListener('keydown',escape);
    return () => { window.removeEventListener('keydown',escape); activeBefore.current?.focus?.(); };
  },[expanded]);
  function retry() { setRevision(n=>n+1); }
  return <>
    <header className="camera-heading" inert={expanded || undefined}>
      <div className={`status-dot ${status === 'playing' ? 'is-playing' : status === 'error' ? 'is-error' : ''}`} />
      <div className="camera-label"><h2>{title}</h2><span aria-live="polite">{modeLabels[status]}</span></div>
      <IconButton label={`Обновить: ${title}`} disabled={!source || !online} onClick={retry}><RefreshCw /></IconButton>
      <IconButton label={`${title} на весь экран`} disabled={!source || !online} onClick={()=>onExpand(id)}><Maximize2 /></IconButton>
    </header>
    <div className={`media-frame ${document ? 'document-frame' : ''} ${expanded ? 'is-expanded' : ''}`}
      data-glass-skip="" role={expanded ? 'dialog' : undefined} aria-modal={expanded ? 'true' : undefined} aria-label={expanded ? title : undefined}>
      {expanded && <div className="viewer-toolbar"><span>{title}</span><button ref={close} className="icon-button" aria-label="Закрыть полный экран" onClick={onClose}><X /></button></div>}
      {!source ? <div className="empty-media"><div className="empty-symbol">{document ? <FileText /> : <Camera />}</div><p>{document ? 'Актуальный план — под рукой' : 'Всё начинается со сцены'}</p><span>{document ? 'Добавьте ссылку на документ в настройках.' : 'Добавьте ссылку, чтобы открыть трансляцию.'}</span><button className="empty-action" onClick={onSettings}>Добавить ссылку<ChevronRight size={16} /></button></div>
        : !online ? <div className="empty-media"><div className="empty-symbol"><WifiOff /></div><p>Камера загрузится, когда вернётся интернет.</p></div>
        : mode === 'video' && !document ? <video key={`${source}:${revision}`} ref={releaseVideoOnUnmount} src={source} controls playsInline muted autoPlay preload="metadata" onPlaying={()=>setStatus('playing')} onLoadedMetadata={()=>setStatus('loaded')} onError={()=>setStatus('error')} aria-label={title} />
        : <iframe key={`${source}:${revision}`} src={source} title={title} referrerPolicy="no-referrer" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-forms allow-presentation allow-downloads" onLoad={()=>setStatus('loaded')} onError={()=>setStatus('error')} />}
      {online && source && ['loading','waiting','error'].includes(status) && <div className={`media-notice ${status !== 'error' ? 'nonblocking' : ''}`} role="status">
        {status === 'loading' ? <><span className="loader" />Открываем {document ? 'документ' : 'трансляцию'}…</> : status === 'waiting' ? <>Плеер пока не ответил. Можно открыть его в Safari.</> : <>Не удалось загрузить ресурс. Проверьте ссылку или откройте её в Safari.</>}
      </div>}
      {expanded && source && <ResourceLink className="viewer-external" href={source}>Открыть в Safari</ResourceLink>}
    </div>
    {source && <div className="resource-footer" inert={expanded || undefined}><span>{mode === 'page' ? 'Если видео не появилось, попробуйте Safari.' : 'Звук включается в плеере.'}</span><ResourceLink href={source}>В Safari</ResourceLink></div>}
  </>;
}

const settingsGroups = [
  [
    { id:'appearance', title:'Оформление', description:'Тема, стекло и анимации', Icon:Palette, tone:'violet' },
    { id:'links', title:'Ссылки', description:'Камеры и план сцены', Icon:LinkIcon, tone:'blue' },
    { id:'behavior', title:'Поведение приложения', description:'Выбор стартового экрана', Icon:SlidersHorizontal, tone:'indigo' },
  ], [
    { id:'about', title:'О приложении', description:'Версия и установка на iPhone', Icon:Info, tone:'amber' },
  ],
];
const settingsItems = settingsGroups.flat();
const settingsPages = Object.fromEntries(settingsItems.map(item=>[item.id,item]));

function SettingsMenu({onSelect,updateAvailable}) {
  return <nav className="settings-stack settings-menu" aria-label="Разделы настроек">
    {settingsGroups.map(group=><section className="surface settings-menu-group" key={group[0].id} aria-label={group[0].id==='appearance'?'Параметры':'О веб-версии'}>
      {group.map(({id,title,description,Icon,tone})=><button type="button" className="settings-menu-row" data-app-update={id==='about' && updateAvailable || undefined} key={id} onClick={()=>onSelect(id)}>
        <span className={`settings-tile tone-${tone}`} aria-hidden="true"><Icon /></span>
        <span className="settings-menu-label"><strong>{title}</strong><small>{id==='about' && updateAvailable ? 'Доступно обновление' : description}</small></span>
        <ChevronRight className="menu-chevron" size={19} aria-hidden="true"/>
      </button>)}
    </section>)}
  </nav>;
}

function AppHeader({tab,page,onBack,heading,expanded,onSupport}) {
  const section=settingsPages[page];
  const title=section?.title ?? titles[tabs.indexOf(tab)];
  const Icon=section?.Icon ?? [Video,Grid2X2,SettingsIcon][tabs.indexOf(tab)];
  const subtitle=section?.description ?? { cameras:'Прямые трансляции', plan:'Актуальный документ', settings:'Параметры приложения' }[tab];
  return <header className={`app-header ${section?'app-header--detail':''} ${tab==='settings'?'app-header--settings':'app-header--media'}`} inert={expanded || undefined}>
    {section && <IconButton label="К списку настроек" onClick={onBack}><ArrowLeft /></IconButton>}
    {(tab==='cameras' || tab==='plan') && <SupportButton onClick={onSupport}/>}
    <span className="hero-symbol" aria-hidden="true"><Icon /></span>
    <h1 className={!section ? 'section-title' : undefined} ref={heading} tabIndex={-1}>{title}</h1>
    <p className="page-subtitle">{subtitle}</p>
  </header>;
}

function Settings({ page, settings, onSave, onTheme, onAppearance, updateAvailable, activateUpdate, onSupport }) {
  const [draft,setDraft] = useState(settings);
  const [touched,setTouched] = useState({});
  const [notice,setNotice] = useState('');
  useEffect(()=>{ if(!notice) return; const timer=setTimeout(()=>setNotice(''),6000); return()=>clearTimeout(timer); },[notice]);
  useEffect(()=>setDraft(settings),[settings.camera1,settings.camera2,settings.plan,settings.mode1,settings.mode2]);
  const invalid = ['camera1','camera2','plan'].some(key=>draft[key].length>4096 || !validResource(draft[key]));
  function submit(e) {
    e.preventDefault(); if(invalid) return;
    try { onSave({...settings,camera1:draft.camera1,camera2:draft.camera2,plan:draft.plan,mode1:draft.mode1,mode2:draft.mode2}); setNotice('Ссылки сохранены на этом устройстве.'); }
    catch { setNotice('Браузер не разрешил сохранить настройки. Проверьте, что доступ к хранилищу сайта включён.'); }
  }
  return <div className="settings-stack">
    {page==='appearance' && <section className="surface appearance"><div className="section-row"><Palette className="section-icon" /><h2>Тема и эффекты</h2></div>
      <div className="preference-row"><div><span>День и ночь</span><small>Нажмите или передвиньте линзу</small></div><ThemeSlider dark={settings.theme==='dark'} onChange={value=>onTheme(value?'dark':'light')} motion={settings.motion}/></div>
      <div className="preference-row"><div><span>Liquid Glass</span><small>Стеклянная линза и мягкие блики</small></div><Toggle label="Liquid Glass" checked={settings.glass} onChange={v=>onAppearance('glass',v)} motion={settings.motion}/></div>
      <div className="preference-row"><div><span>Снегопад</span><small>Падающий снег в шапке и по краям</small></div><Toggle label="Снегопад" checked={settings.snow} onChange={v=>onAppearance('snow',v)} motion={settings.motion}/></div>
      <div className="preference-row"><div><span>Анимации интерфейса</span><small>С учётом настроек движения iPhone</small></div><Toggle label="Анимации интерфейса" checked={settings.motion} onChange={v=>onAppearance('motion',v)} motion={settings.motion}/></div>
    </section>}
    {page==='links' && <section className="surface" id="links"><div className="section-row"><LinkIcon className="section-icon"/><div><h2>Рабочие ссылки</h2></div></div>
      <form onSubmit={submit} data-glass-skip="">
        {['camera1','camera2','plan'].map((key,index)=><div className="field-group" key={key}>
          <label htmlFor={key}>{['Камера 1','Камера 2','План сцены'][index]}</label>
          <input id={key} name={key} type="url" inputMode="url" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://…" value={draft[key]} maxLength={4096} onChange={e=>{setDraft({...draft,[key]:e.target.value}); setNotice('');}} onBlur={()=>setTouched({...touched,[key]:true})} aria-invalid={!!(touched[key]&&!validResource(draft[key]))} aria-describedby={touched[key]&&!validResource(draft[key])?`${key}-error`:undefined}/>
          {touched[key]&&!validResource(draft[key]) && <small id={`${key}-error`} className="field-error">Нужна полная HTTPS-ссылка без логина и пароля в адресе.</small>}
          {index<2 && <div className="mode-row"><span>Открывать как</span><div className="plain-segments" role="group" aria-label={`Тип ссылки камеры ${index+1}`}>
            {[['page','Страница'],['video','Видеопоток']].map(([mode,label])=><button key={mode} type="button" aria-pressed={draft[`mode${index+1}`]===mode} onClick={()=>setDraft({...draft,[`mode${index+1}`]:mode})}>{label}</button>)}
          </div></div>}
        </div>)}
        <p className="field-help">Для обычной ссылки камеры оставьте «Страница». «Видеопоток» предназначен для прямой ссылки на видео или HLS.</p>
        <button className="primary-button" type="submit" disabled={invalid}>Сохранить ссылки</button>
      </form>
      <div className="privacy-note"><ShieldCheck size={18}/><p>Ссылки остаются в браузере на этом устройстве. Они не добавляются в код сайта и не отправляются разработчику. Ресурсы открываются напрямую у их владельцев.</p></div>
    </section>}
    {page==='behavior' && <section className="surface"><div className="section-row"><SlidersHorizontal className="section-icon"/><div><h2>Запуск</h2></div></div>
      <div className="preference-label"><span>Стартовый экран</span><small>Какой раздел открывать при запуске</small></div>
      {settings.motion ? <GlassSegmented className="startup-segments" aria-label="Стартовый экран" options={['Камеры','План','Последний']} value={['cameras','plan','last'].indexOf(settings.start)} onChange={index=>onAppearance('start',['cameras','plan','last'][index])} intensity={settings.glass?2:1}/>
        : <div className="native-start" role="group" aria-label="Стартовый экран">{['Камеры','План','Последний'].map((label,index)=><button key={label} aria-pressed={settings.start===['cameras','plan','last'][index]} onClick={()=>onAppearance('start',['cameras','plan','last'][index])}>{label}</button>)}</div>}
    </section>}
    {page==='about' && <section className="surface"><div className="section-row"><span className="backstage-logo" aria-hidden="true"/><div><h2>Backstage</h2><p>Веб-версия · 1.0.6</p></div></div><p className="body-copy">Независимое некоммерческое приложение для сотрудников театра. Не является официальным программным продуктом театра.</p>
      <InstallGuide/>
      {updateAvailable && <button className="secondary-button" onClick={activateUpdate}><RefreshCw size={18}/>Обновить веб-приложение</button>}
      <AboutSupportButton onClick={onSupport}/>
    </section>}
    {notice && <p className="save-notice" role="status">{notice}</p>}
  </div>;
}

function App() {
  const [settings,setSettings] = useState(()=>loadSettings(storage));
  const [tab,setTab] = useState(()=>initialTab(loadSettings(storage),storage));
  const [expanded,setExpanded] = useState(null);
  const [selectedCamera,setSelectedCamera] = useState(null);
  const [supportOpen,setSupportOpen] = useState(false);
  const [settingsPage,setSettingsPage] = useState(null);
  const [themeSweep,setThemeSweep] = useState(0);
  const [online,setOnline] = useState(navigator.onLine);
  const stagePlan = useStagePlan(settings.plan, online);
  const [error,setError] = useState('');
  const [update,setUpdate] = useState(null);
  const [activatingUpdate,setActivatingUpdate] = useState(false);
  const [planNoticeActive,setPlanNoticeActive] = useState(false);
  const registration=useRef(null);
  const heading=useRef(null);
  const scrollArea=useRef(null);
  const viewportShell=useRef(null);
  const firstTab=useRef(true);
  const routeShell=useRef(null);
  const outgoing=useRef(null);
  const pendingRoute=useRef(null);
  const previousHeader=useRef(0);
  const route=tab+':'+(tab==='settings' ? settingsPage??'' : '');
  const referenceGlass=useReferenceGlass(settings.motion && settings.glass);
  const destIndex=tabs.indexOf(tab);
  const [presented,setPresented]=useState(()=>({key:route,tab,stage:null}));
  if(presented.key!==route) {
    const stage=presented.tab===tab ? (settingsPage?'detail':'list') : 'tabs';
    setPresented({key:route,tab,stage});
  }
  function persist(value) { const next=saveSettings(storage,value); setSettings(next); setError(''); }
  function appearance(key,value) { try { persist({...settings,[key]:value}); if(key==='theme' && value!==settings.theme && settings.motion) setThemeSweep(n=>n+1); } catch { setError('Настройки не удалось сохранить в браузере.'); } }
  const cancelExit=useCallback(()=>{
    if(outgoing.current!==null) {
      clearTimeout(outgoing.current);
      outgoing.current=null;
    }
    pendingRoute.current=null;
    routeShell.current?.removeAttribute('data-route-exit');
    routeShell.current?.querySelectorAll(':scope > .app-header > *, :scope > main > *').forEach(element=>{
      element.style.removeProperty('--route-exit-opacity');
      element.style.removeProperty('--route-exit-transform');
    });
    previousHeader.current=0;
  },[]);
  const changeRoute=useCallback(apply=>{
    const shell=routeShell.current;
    if(!shell || !settings.motion || expanded!==null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cancelExit();apply();return;
    }
    // A rapid second tap changes the pending destination without restarting
    // the exit animation, or allowing a superseded route to briefly appear.
    pendingRoute.current=apply;
    if(outgoing.current!==null) return;
    shell.querySelectorAll(':scope > .app-header > *, :scope > main > *').forEach(element=>{
      const style=getComputedStyle(element);
      element.style.setProperty('--route-exit-opacity',style.opacity);
      element.style.setProperty('--route-exit-transform',style.transform);
    });
    shell.setAttribute('data-route-exit','');
    outgoing.current=setTimeout(()=>{
      outgoing.current=null;
      const content=shell.querySelector(':scope > main');
      const transform=content && getComputedStyle(content).transform;
      const offset=transform && transform!=='none' ? new DOMMatrixReadOnly(transform).m42 : 0;
      previousHeader.current=(shell.firstElementChild?.offsetHeight ?? 0)+offset;
      const next=pendingRoute.current;pendingRoute.current=null;
      next?.();
    },160);
  },[cancelExit,settings.motion,expanded]);
  useEffect(()=>cancelExit,[cancelExit]);
  useLayoutEffect(()=>{
    const shell=routeShell.current;
    const to=shell?.firstElementChild?.offsetHeight;
    if(to && previousHeader.current && settings.motion) {
      // The gradient extends 68px below the header; use its full height.
      shell.style.setProperty('--route-header-ratio', String((previousHeader.current+68)/(to+68)));
      shell.style.setProperty('--route-content-offset', String(previousHeader.current-to)+'px');
    }
    previousHeader.current=0;
  },[route,settings.motion]);
  useEffect(()=>{
    if(!presented.stage) return;
    const timer=setTimeout(()=>setPresented(current=>current.key===route ? {...current,stage:null} : current),540);
    return ()=>clearTimeout(timer);
  },[route,presented.stage]);
  const selectTab=useCallback(index=>{
    const next=tabs[index];
    if(!next || next===tab) { if(outgoing.current!==null) cancelExit(); return; }
    changeRoute(()=>{
      if(next!=='settings' && history.state?.backstageSettings) history.replaceState(null,'');
      if(next!=='settings') setSettingsPage(null);
      setTab(next);
    });
  },[tab,cancelExit,changeRoute]);
  function applySettingsPage(page) {
    if(!history.state?.backstageSettings) history.pushState({backstageSettings:page},'');
    else history.replaceState({backstageSettings:page},'');
    setTab('settings');
    setSettingsPage(page);
  }
  function selectSettingsPage(page) { changeRoute(()=>applySettingsPage(page)); }
  function backToSettings() {
    if(history.state?.backstageSettings) history.back();
    else changeRoute(()=>setSettingsPage(null));
  }
  function expand(id) {
    cancelExit();
    setPresented(current=>({...current,stage:null}));
    if(id===0 || id===1) setSelectedCamera(id);
    history.pushState({novatViewer:id},'');
    setExpanded(id);
  }
  function closeViewer() { if(history.state?.novatViewer !== undefined) history.back(); else setExpanded(null); }
  function openSettings() { selectSettingsPage('links'); }
  useEffect(()=>{
    const close=()=>{
      const raw=history.state?.backstageSettings;
      const page=Object.hasOwn(settingsPages,raw)?raw:null;
      setExpanded(null);
      const apply=()=>{ if(page) setTab('settings'); setSettingsPage(page); };
      if(expanded!==null || (page===settingsPage && (!page || tab==='settings'))) {
        cancelExit(); apply();
      } else {
        changeRoute(apply);
      }
    };
    window.addEventListener('popstate',close);
    return ()=>window.removeEventListener('popstate',close);
  },[tab,settingsPage,expanded,cancelExit,changeRoute]);
  useEffect(()=>{
    const network=()=>setOnline(navigator.onLine);
    const events=['online','offline','pageshow'];
    events.forEach(event=>window.addEventListener(event,network));
    document.addEventListener('visibilitychange',network);
    return ()=>{
      events.forEach(event=>window.removeEventListener(event,network));
      document.removeEventListener('visibilitychange',network);
    };
  },[]);
  useLayoutEffect(()=>{
    const shell=viewportShell.current;
    const viewport=window.visualViewport;
    if(!shell || !viewport) return;
    let frame=0;
    function sync() {
      const root=document.documentElement;
      const editing=Boolean(document.activeElement?.matches(
        'textarea, input:not([type]), input[type=text], input[type=url], input[type=email], input[type=search], input[type=tel], input[type=password], [contenteditable=true]'
      ));
      const {bottom,keyboard}=appViewportLayout(viewport,{
        iosHome:root.hasAttribute('data-ios-home'),layoutHeight:root.clientHeight,editing
      });
      if(bottom!==null) shell.style.setProperty('--visible-bottom',`${bottom}px`);
      else shell.style.removeProperty('--visible-bottom');
      shell.toggleAttribute('data-keyboard',keyboard);
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(sync);
    }
    sync();
    viewport.addEventListener('resize',schedule);
    viewport.addEventListener('scroll',schedule);
    window.addEventListener('pageshow',schedule);
    document.addEventListener('focusin',schedule);
    document.addEventListener('focusout',schedule);
    return ()=>{
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize',schedule);
      viewport.removeEventListener('scroll',schedule);
      window.removeEventListener('pageshow',schedule);
      document.removeEventListener('focusin',schedule);
      document.removeEventListener('focusout',schedule);
    };
  },[]);
  useEffect(()=>{
    const shell=viewportShell.current;
    if(!shell || tab!=='plan') {setPlanNoticeActive(false);return;}
    const sync=()=>setPlanNoticeActive(!!shell.querySelector('.plan-status-toast[data-visible="true"]'));
    const observer=new MutationObserver(sync);
    observer.observe(shell,{childList:true,subtree:true,attributes:true,attributeFilter:['data-visible']});
    sync();return()=>observer.disconnect();
  },[tab]);
  useEffect(()=>{ window.document.body.classList.toggle('viewer-open',expanded!==null); return()=>window.document.body.classList.remove('viewer-open'); },[expanded]);
  useEffect(()=>{
    const root=window.document.documentElement; root.dataset.theme=settings.theme; root.dataset.motion=settings.motion?'on':'off'; root.dataset.glass=settings.glass?'on':'off';
    window.document.querySelector('meta[name="theme-color"]').content=
      getComputedStyle(root).getPropertyValue('--status-tint').trim() || '#30234f';
    setGlassQuality(settings.glass?'auto':'low');
  },[settings.theme,settings.motion,settings.glass]);
  useLayoutEffect(()=>{
    try { localStorage.setItem('novat-web-last-tab',tab); } catch {}
    if(firstTab.current) {firstTab.current=false;return;}
    scrollArea.current?.scrollTo({top:0,behavior:'instant'}); heading.current?.focus({preventScroll:true});
  },[tab,settingsPage]);
  useEffect(()=>{
    if(!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
    let checkedAt=0;
    const check=()=>{
      const reg=registration.current;
      if(!reg || !navigator.onLine || document.hidden || Date.now()-checkedAt<60000) return;
      checkedAt=Date.now();
      reg.update().catch(()=>{});
    };
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL, updateViaCache:'none' }).then(reg=>{
      registration.current=reg;
      const watchWorker=worker=>{
        if(!worker) return;
        const sync=()=>{
          if(worker.state==='installed' && navigator.serviceWorker.controller) setUpdate(worker);
          if(['activated','redundant'].includes(worker.state)) setUpdate(current=>current===worker?null:current);
        };
        worker.addEventListener('statechange',sync);sync();
      };
      watchWorker(reg.waiting);
      const watchInstall=()=>watchWorker(reg.installing);
      reg.addEventListener('updatefound',watchInstall);
      watchInstall();
      check();
    }).catch(()=>{});
    window.addEventListener('online',check);
    window.addEventListener('pageshow',check);
    document.addEventListener('visibilitychange',check);
    let refreshing=false; const changed=()=>{ if(!refreshing && navigator.serviceWorker.controller && registration.current?.active) { refreshing=true; location.reload(); } };
    // Reload only after the user has explicitly accepted an update.
    const accept=()=>{ navigator.serviceWorker.addEventListener('controllerchange',changed,{once:true}); };
    window.addEventListener('novat-accept-update',accept);
    return()=>{
      window.removeEventListener('online',check); window.removeEventListener('pageshow',check);
      document.removeEventListener('visibilitychange',check);
      window.removeEventListener('novat-accept-update',accept);
      navigator.serviceWorker.removeEventListener('controllerchange',changed);
    };
  },[]);
  function activateUpdate() {
    const worker=registration.current?.waiting ?? update;
    if(activatingUpdate || !worker || worker.state!=='installed') return;
    setActivatingUpdate(true);
    window.dispatchEvent(new Event('novat-accept-update'));
    try {worker.postMessage('ACTIVATE_UPDATE');} catch {setActivatingUpdate(false);}
  }
  const activeCamera=selectedCamera ?? (!settings.camera1 && settings.camera2 ? 1 : 0);
  const cameraIds=settings.dataSaver ? [activeCamera] : [0,1];
  const legacyDock=settings.motion
    ? <StableGlassNav aria-label="Основные разделы" items={navItems} activeIndex={destIndex} onChange={selectTab} intensity={settings.glass?2:1}/>
    : <nav className="fallback-nav" aria-label="Основные разделы" role="tablist">{titles.map((label,index)=><button role="tab" key={label} aria-selected={tab===tabs[index]} onClick={()=>selectTab(index)}>{icons[index]}<span>{label}</span></button>)}</nav>;
  return <>
    <div className="app-viewport" ref={viewportShell}>
    {settings.snow && settings.motion && expanded===null && <Snowfall theme={settings.theme}/>}
    <FestiveFlyby enabled={settings.snow && settings.motion && expanded===null}/>
    {themeSweep > 0 && <div className="theme-sweep" aria-hidden="true" key={themeSweep}/>}
    <div className="app-scroll" ref={scrollArea}>
    <div className="app-shell" key={route} ref={routeShell} data-route-enter={settings.motion ? presented.stage??undefined : undefined}>
    <AppHeader tab={tab} page={tab==='settings'?settingsPage:null} onBack={backToSettings} heading={heading} expanded={expanded!==null} onSupport={()=>setSupportOpen(true)}/>
    <main id="content">
      {!online && <div className="info-banner" role="status"><WifiOff size={20}/><span>{tab==='plan' ? 'Без интернета. Если копия плана сохранена, она доступна.' : tab==='cameras' ? 'Без интернета. Камеры загрузятся, когда сеть вернётся.' : 'Без интернета.'}</span></div>}
      {error && <div className="info-banner" role="alert">{error}</div>}
      {tab==='cameras' && <>
        <section className="surface camera-traffic" aria-label="Режим трансляций" inert={expanded!==null || undefined}>
          <div className="preference-row"><div><span>Экономия трафика</span><small>Загружается только выбранная камера</small></div>
            <Toggle label="Экономия трафика" checked={settings.dataSaver} onChange={value=>appearance('dataSaver',value)} motion={false}/>
          </div>
          {settings.dataSaver && <div className="plain-segments camera-picker" role="group" aria-label="Выбор камеры">
            {[0,1].map(index=><button type="button" key={index} aria-pressed={index===activeCamera} onClick={()=>setSelectedCamera(index)}>Камера {index+1}</button>)}
          </div>}
        </section>
        <div className={`camera-list ${settings.dataSaver ? 'camera-list--single' : ''}`}>{cameraIds.map(index=><article className="surface camera-card" key={index} inert={expanded!==null && expanded!==index || undefined}>
          <MediaView online={online} id={index} title={`Камера ${index+1}`} source={settings[`camera${index+1}`]} mode={settings[`mode${index+1}`]} expanded={expanded===index} onExpand={expand} onClose={closeViewer} onSettings={openSettings}/>
        </article>)}</div>
        <aside className="quiet-note" inert={expanded!==null || undefined}><ShieldCheck size={18}/><p>Только ваши рабочие ссылки.<br/>Добавляются в настройках этого устройства.</p></aside>
      </>}
      {tab==='plan' && <article className="surface camera-card document-card" data-glass-skip=""><React.Suspense fallback={<p className="pdf-message" role="status">Открываем просмотрщик PDF…</p>}><PdfPlan key={settings.plan} source={settings.plan} plan={stagePlan} toastHost={viewportShell} expanded={expanded===2} onExpand={expand} onClose={closeViewer} onSettings={openSettings}/></React.Suspense></article>}
      {tab==='settings' && (settingsPage ? <Settings key={settingsPage} page={settingsPage} settings={settings} onSave={persist} onTheme={value=>appearance('theme',value)} onAppearance={appearance} onSupport={()=>setSupportOpen(true)} updateAvailable={!!update} activateUpdate={activateUpdate}/> : <SettingsMenu onSelect={selectSettingsPage} updateAvailable={!!update}/>)}
    </main>
    </div>
    </div>
    <AppUpdateToast worker={update} eligible={expanded===null && !supportOpen && (tab!=='plan' || !planNoticeActive) && !(tab==='settings' && settingsPage==='links')} onActivate={activateUpdate} activating={activatingUpdate}/>
    <div className="bottom-nav" data-update-available={!!update || undefined} inert={expanded!==null || undefined}>
      {referenceGlass
        ? <OpticsBoundary fallback={legacyDock}><ReferenceTabs items={navItems} active={destIndex} onSelect={selectTab}/></OpticsBoundary>
        : legacyDock}
    </div>
    </div>
    <SupportSheet open={supportOpen} onClose={()=>setSupportOpen(false)} online={online} motion={settings.motion}/>
  </>;
}

class ErrorBoundary extends React.Component {
  state={failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() { return this.state.failed ? <main className="fatal"><FileText size={32}/><h1>Не удалось открыть приложение</h1><p>Попробуйте перезагрузить страницу. Сохранённые ссылки останутся в этом браузере.</p><button className="primary-button" onClick={()=>location.reload()}>Перезагрузить</button></main> : this.props.children; }
}
createRoot(window.document.getElementById('root')).render(<ErrorBoundary><App/></ErrorBoundary>);

