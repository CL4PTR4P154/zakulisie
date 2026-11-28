import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GlassNav, GlassSwitch, GlassSegmented, setGlassQuality } from '@zakisheriff/liquid-glass';
import '@zakisheriff/liquid-glass/styles.css';
import { Camera, Layers, Settings as SettingsIcon, Sun, Moon, Link as LinkIcon, ExternalLink, Maximize2, X, RefreshCw, FileText, ShieldCheck, Download, ChevronRight, Check, WifiOff, SlidersHorizontal, CircleHelp } from 'lucide-react';
import { loadSettings, saveSettings, validResource, initialTab, diagnosticReport } from './settings.mjs';
import './styles.css';
const PdfPlan = React.lazy(() => import('./PdfPlan.jsx'));

const tabs = ['cameras','plan','settings'];
const titles = ['Камеры','План сцены','Настройки'];
const icons = [<Camera />, <Layers />, <SettingsIcon />];
const navItems = titles.map((label, i) => ({label, icon: icons[i]}));
const StableGlassNav = React.memo(GlassNav);
const modeLabels = { empty:'Ссылка не добавлена', loading:'Открытие…', loaded:'Страница загружена', playing:'Видео воспроизводится', error:'Не удалось загрузить', waiting:'Ожидание ответа' };
const storage = { getItem:key=>window.localStorage.getItem(key), setItem:(key,value)=>window.localStorage.setItem(key,value) };
function IconButton({ label, children, ...props }) { return <button className="icon-button" aria-label={label} title={label} {...props}>{children}</button>; }
function ResourceLink({ href, children, className = 'text-link' }) { return <a className={className} href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{children}<ExternalLink size={16} aria-hidden="true" /></a>; }
function Toggle({checked,onChange,label,motion}) {
  if(motion) return <GlassSwitch checked={checked} onChange={onChange} aria-label={label} tint="var(--accent)" intensity={2}/>;
  return <label className="native-switch"><input type="checkbox" role="switch" aria-label={label} checked={checked} onChange={e=>onChange(e.target.checked)}/><span/></label>;
}

function MediaView({ id, title, source, mode = 'page', document = false, expanded, onExpand, onClose, onSettings, reportState }) {
  const [revision,setRevision] = useState(0);
  const [status,setStatus] = useState(source ? 'loading' : 'empty');
  const close = useRef(null);
  const activeBefore = useRef(null);
  useEffect(() => {
    const next = source ? 'loading' : 'empty'; setStatus(next); reportState(id,next);
    if (!source) return;
    const timeout = setTimeout(() => { setStatus(s => s === 'loading' ? 'waiting' : s); },20000);
    return () => clearTimeout(timeout);
  },[source,revision]);
  useEffect(() => { reportState(id,status); },[status]);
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
      <IconButton label={`Обновить: ${title}`} disabled={!source} onClick={retry}><RefreshCw /></IconButton>
      <IconButton label={`${title} на весь экран`} disabled={!source} onClick={()=>onExpand(id)}><Maximize2 /></IconButton>
    </header>
    <div className={`media-frame ${document ? 'document-frame' : ''} ${expanded ? 'is-expanded' : ''}`}
      role={expanded ? 'dialog' : undefined} aria-modal={expanded ? 'true' : undefined} aria-label={expanded ? title : undefined}>
      {expanded && <div className="viewer-toolbar"><span>{title}</span><button ref={close} className="icon-button" aria-label="Закрыть полный экран" onClick={onClose}><X /></button></div>}
      {!source ? <div className="empty-media"><div className="empty-symbol">{document ? <FileText /> : <Camera />}</div><p>{document ? 'Актуальный план — под рукой' : 'Всё начинается со сцены'}</p><span>{document ? 'Добавьте ссылку на документ в настройках.' : 'Добавьте ссылку, чтобы открыть трансляцию.'}</span><button className="empty-action" onClick={onSettings}>Добавить ссылку<ChevronRight size={16} /></button></div>
        : mode === 'video' && !document ? <video key={`${source}:${revision}`} src={source} controls playsInline muted autoPlay preload="metadata" onPlaying={()=>setStatus('playing')} onLoadedMetadata={()=>setStatus('loaded')} onError={()=>setStatus('error')} aria-label={title} />
        : <iframe key={`${source}:${revision}`} src={source} title={title} referrerPolicy="no-referrer" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-forms allow-presentation allow-downloads" onLoad={()=>setStatus('loaded')} onError={()=>setStatus('error')} />}
      {source && ['loading','waiting','error'].includes(status) && <div className={`media-notice ${status !== 'error' ? 'nonblocking' : ''}`} role="status">
        {status === 'loading' ? <><span className="loader" />Открываем {document ? 'документ' : 'трансляцию'}…</> : status === 'waiting' ? <>Плеер пока не ответил. Можно открыть его в Safari.</> : <>Не удалось загрузить ресурс. Проверьте ссылку или откройте её в Safari.</>}
      </div>}
      {expanded && source && <ResourceLink className="viewer-external" href={source}>Открыть в Safari</ResourceLink>}
    </div>
    {source && <div className="resource-footer" inert={expanded || undefined}><span>{mode === 'page' ? 'Если видео не появилось, попробуйте Safari.' : 'Звук включается в плеере.'}</span><ResourceLink href={source}>В Safari</ResourceLink></div>}
  </>;
}

function Settings({ settings, onSave, onTheme, onAppearance, states, updateAvailable, activateUpdate }) {
  const [draft,setDraft] = useState(settings);
  const [touched,setTouched] = useState({});
  const [notice,setNotice] = useState('');
  useEffect(()=>{ if(!notice) return; const timer=setTimeout(()=>setNotice(''),6000); return()=>clearTimeout(timer); },[notice]);
  const [checks,setChecks] = useState({cameras:false,fullscreen:false,glass:false});
  useEffect(()=>setDraft(settings),[settings.camera1,settings.camera2,settings.plan,settings.mode1,settings.mode2]);
  const invalid = ['camera1','camera2','plan'].some(key=>draft[key].length>4096 || !validResource(draft[key]));
  const linkRef=useRef(null);
  useEffect(()=>{ try { if(sessionStorage.getItem('novat-focus-links')) { sessionStorage.removeItem('novat-focus-links'); linkRef.current?.focus(); } } catch {} },[]);
  function submit(e) {
    e.preventDefault(); if(invalid) return;
    try { onSave({...settings,camera1:draft.camera1,camera2:draft.camera2,plan:draft.plan,mode1:draft.mode1,mode2:draft.mode2}); setNotice('Ссылки сохранены на этом устройстве.'); }
    catch { setNotice('Браузер не разрешил сохранить настройки. Проверьте, что доступ к хранилищу сайта включён.'); }
  }
  async function shareReport() {
    const text=diagnosticReport(settings,states,checks,{agent:navigator.userAgent,standalone:matchMedia('(display-mode: standalone)').matches || navigator.standalone});
    const file=new File([text], 'zakulisie-web-check.txt', {type:'text/plain'});
    if(navigator.canShare?.({files:[file]})) {
      try { await navigator.share({files:[file],title:'Проверка Закулисья на iPhone'}); return; }
      catch(e) { if(e.name==='AbortError') return; }
    }
    const url=URL.createObjectURL(file); const anchor=window.document.createElement('a'); anchor.href=url; anchor.download=file.name; anchor.click(); setTimeout(()=>URL.revokeObjectURL(url),30000);
    setNotice('Отчёт подготовлен. Адреса камер и документа в него не включены.');
  }
  return <div className="settings-stack">
    <section className="surface appearance"><div className="section-row"><Sun className="gold-icon" /><div><h2>Оформление</h2><p>Знакомый стиль, новое стекло</p></div>
      <div className="theme-control"><Sun size={18}/><Toggle label="Ночная тема" checked={settings.theme==='dark'} onChange={value=>onTheme(value?'dark':'light')} motion={settings.motion}/><Moon size={18}/></div></div>
      <div className="preference-row"><div><span>Liquid Glass</span><small>Стеклянная линза и мягкие блики</small></div><Toggle label="Liquid Glass" checked={settings.glass} onChange={v=>onAppearance('glass',v)} motion={settings.motion}/></div>
      <div className="preference-row"><div><span>Анимации интерфейса</span><small>С учётом настроек движения iPhone</small></div><Toggle label="Анимации интерфейса" checked={settings.motion} onChange={v=>onAppearance('motion',v)} motion={settings.motion}/></div>
    </section>
    <section className="surface" id="links"><div className="section-row"><LinkIcon className="gold-icon"/><div><h2>Ссылки</h2><p>Камеры и актуальный документ</p></div></div>
      <form onSubmit={submit}>
        {['camera1','camera2','plan'].map((key,index)=><div className="field-group" key={key}>
          <label htmlFor={key}>{['Камера 1','Камера 2','План сцены'][index]}</label>
          <input ref={index===0?linkRef:undefined} id={key} name={key} type="url" inputMode="url" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://…" value={draft[key]} maxLength={4096} onChange={e=>{setDraft({...draft,[key]:e.target.value}); setNotice('');}} onBlur={()=>setTouched({...touched,[key]:true})} aria-invalid={!!(touched[key]&&!validResource(draft[key]))} aria-describedby={touched[key]&&!validResource(draft[key])?`${key}-error`:undefined}/>
          {touched[key]&&!validResource(draft[key]) && <small id={`${key}-error`} className="field-error">Нужна полная HTTPS-ссылка без логина и пароля в адресе.</small>}
          {index<2 && <div className="mode-row"><span>Открывать как</span><div className="plain-segments" role="group" aria-label={`Тип ссылки камеры ${index+1}`}>
            {[['page','Страница'],['video','Видеопоток']].map(([mode,label])=><button key={mode} type="button" aria-pressed={draft[`mode${index+1}`]===mode} onClick={()=>setDraft({...draft,[`mode${index+1}`]:mode})}>{label}</button>)}
          </div></div>}
        </div>)}
        <p className="field-help">Для обычной ссылки камеры оставьте «Страница». «Видеопоток» предназначен для прямой ссылки на видео или HLS.</p>
        <button className="primary-button" type="submit" disabled={invalid}>Сохранить ссылки</button>
      </form>
      <div className="privacy-note"><ShieldCheck size={18}/><p>Ссылки остаются в браузере на этом устройстве. Они не добавляются в код сайта и не отправляются разработчику. Ресурсы открываются напрямую у их владельцев.</p></div>
    </section>
    <section className="surface"><div className="section-row"><SlidersHorizontal className="gold-icon"/><div><h2>Запуск</h2><p>Какой раздел открывать первым</p></div></div>
      {settings.motion ? <GlassSegmented className="startup-segments" aria-label="Стартовый экран" options={['Камеры','План','Последний']} value={['cameras','plan','last'].indexOf(settings.start)} onChange={index=>onAppearance('start',['cameras','plan','last'][index])} intensity={settings.glass?2:1}/>
        : <div className="native-start" role="group" aria-label="Стартовый экран">{['Камеры','План','Последний'].map((label,index)=><button key={label} aria-pressed={settings.start===['cameras','plan','last'][index]} onClick={()=>onAppearance('start',['cameras','plan','last'][index])}>{label}</button>)}</div>}
    </section>
    <section className="surface"><div className="section-row"><CircleHelp className="gold-icon"/><div><h2>Проверка на iPhone</h2><p>Первый этап веб-версии</p></div></div>
      <p className="body-copy">Открытие ссылки в Safari ещё не гарантирует, что сайт разрешает показать плеер внутри приложения. Отметьте то, что удалось проверить.</p>
      {Object.entries({cameras:'Обе трансляции видны в карточках',fullscreen:'Развёрнутый просмотр работает',glass:'Стекло и анимации работают плавно'}).map(([key,label])=><label className="check-row" key={key}><input type="checkbox" checked={checks[key]} onChange={e=>setChecks({...checks,[key]:e.target.checked})}/><span>{label}</span></label>)}
      <button className="secondary-button" onClick={shareReport}><Download size={18}/>Отправить отчёт проверки</button>
      <p className="field-help">В отчёте — только результаты проверки и параметры интерфейса. Ссылок и содержимого ресурсов в нём нет.</p>
    </section>
    <section className="surface"><div className="section-row"><FileText className="gold-icon"/><div><h2>Закулисье</h2><p>Веб-прототип · 0.2.0</p></div></div><p className="body-copy">Независимое некоммерческое приложение для удобства работы сотрудников реквизиторского цеха. Не является официальным программным продуктом театра.</p>
      <p className="field-help">Чтобы добавить на главный экран iPhone: в Safari откройте меню «Поделиться», затем «На экран “Домой”».</p>
      {updateAvailable && <button className="secondary-button" onClick={activateUpdate}><RefreshCw size={18}/>Обновить веб-приложение</button>}
    </section>
    {notice && <p className="save-notice" role="status">{notice}</p>}
  </div>;
}

function App() {
  const [settings,setSettings] = useState(()=>loadSettings(storage));
  const [tab,setTab] = useState(()=>initialTab(loadSettings(storage),storage));
  const [expanded,setExpanded] = useState(null);
  const [states,setStates] = useState(['empty','empty','empty']);
  const [online,setOnline] = useState(navigator.onLine);
  const [error,setError] = useState('');
  const [update,setUpdate] = useState(null);
  const registration=useRef(null);
  const heading=useRef(null);
  const firstTab=useRef(true);
  function persist(value) { const next=saveSettings(storage,value); setSettings(next); setError(''); }
  function appearance(key,value) { try { persist({...settings,[key]:value}); } catch { setError('Настройки не удалось сохранить в браузере.'); } }
  const reportState = useCallback((id,status) => { setStates(previous=>{ if(previous[id]===status) return previous; const next=[...previous]; next[id]=status; return next; }); }, []);
  const selectTab = useCallback(index => setTab(tabs[index]), []);
  function expand(id) { history.pushState({novatViewer:id},''); setExpanded(id); }
  function closeViewer() { if(history.state?.novatViewer !== undefined) history.back(); else setExpanded(null); }
  function openSettings() { try { sessionStorage.setItem('novat-focus-links','1'); } catch {} setTab('settings'); }
  useEffect(()=>{
    const close=()=>setExpanded(null); window.addEventListener('popstate',close);
    const network=()=>setOnline(navigator.onLine); window.addEventListener('online',network); window.addEventListener('offline',network);
    return ()=>{window.removeEventListener('popstate',close);window.removeEventListener('online',network);window.removeEventListener('offline',network);};
  },[]);
  useEffect(()=>{ window.document.body.classList.toggle('viewer-open',expanded!==null); return()=>window.document.body.classList.remove('viewer-open'); },[expanded]);
  useEffect(()=>{
    const root=window.document.documentElement; root.dataset.theme=settings.theme; root.dataset.motion=settings.motion?'on':'off'; root.dataset.glass=settings.glass?'on':'off';
    window.document.querySelector('meta[name="theme-color"]').content=settings.theme==='dark'?'#17191f':'#ede1d5';
    setGlassQuality(settings.glass?'auto':'low');
  },[settings.theme,settings.motion,settings.glass]);
  useEffect(()=>{
    try { localStorage.setItem('novat-web-last-tab',tab); } catch {}
    if(firstTab.current) {firstTab.current=false;return;}
    window.scrollTo({top:0,behavior:'instant'}); heading.current?.focus({preventScroll:true});
  },[tab]);
  useEffect(()=>{
    if(!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).then(reg=>{
      registration.current=reg; if(reg.waiting) setUpdate(reg.waiting);
      reg.addEventListener('updatefound',()=>{ const worker=reg.installing; worker?.addEventListener('statechange',()=>{if(worker.state==='installed' && navigator.serviceWorker.controller) setUpdate(worker);}); });
    }).catch(()=>{});
    let refreshing=false; const changed=()=>{ if(!refreshing && navigator.serviceWorker.controller && registration.current?.active) { refreshing=true; location.reload(); } };
    // Reload only after the user has explicitly accepted an update.
    const accept=()=>{ navigator.serviceWorker.addEventListener('controllerchange',changed,{once:true}); };
    window.addEventListener('novat-accept-update',accept);
    return()=>{window.removeEventListener('novat-accept-update',accept);navigator.serviceWorker.removeEventListener('controllerchange',changed);};
  },[]);
  return <div className="app-shell">
    <header className="app-header" inert={expanded!==null || undefined}><div className="title-row"><h1 ref={heading} tabIndex={-1}>{titles[tabs.indexOf(tab)]}</h1><span className="web-badge">Web</span></div><p className="page-subtitle">{tab==='cameras'?'Сцена ближе, где бы вы ни были.':tab==='plan'?'Актуальный документ для вашей работы.':'Всё нужное — в привычном порядке.'}</p></header>
    <main id="content">
      {!online && <div className="info-banner" role="status"><WifiOff size={20}/><span>Нет подключения. Для камер и документа нужна сеть.</span></div>}
      {error && <div className="info-banner" role="alert">{error}</div>}
      {tab==='cameras' && <>
        <div className="camera-list">{[0,1].map(index=><article className="surface camera-card" key={index} inert={expanded!==null && expanded!==index || undefined}>
          <MediaView id={index} title={`Камера ${index+1}`} source={settings[`camera${index+1}`]} mode={settings[`mode${index+1}`]} expanded={expanded===index} onExpand={expand} onClose={closeViewer} onSettings={openSettings} reportState={reportState}/>
        </article>)}</div>
        <aside className="quiet-note" inert={expanded!==null || undefined}><ShieldCheck size={18}/><p>Только ваши рабочие ссылки.<br/>Добавляются в настройках этого устройства.</p></aside>
      </>}
      {tab==='plan' && <article className="surface camera-card document-card"><React.Suspense fallback={<p className="pdf-message" role="status">Открываем просмотрщик PDF…</p>}><PdfPlan source={settings.plan} expanded={expanded===2} onExpand={expand} onClose={closeViewer} onSettings={openSettings} reportState={reportState}/></React.Suspense></article>}
      {tab==='settings' && <Settings settings={settings} onSave={persist} onTheme={value=>appearance('theme',value)} onAppearance={appearance} states={states} updateAvailable={!!update} activateUpdate={()=>{window.dispatchEvent(new Event('novat-accept-update'));update?.postMessage('ACTIVATE_UPDATE');}}/>}
    </main>
    <div className="bottom-nav" inert={expanded!==null || undefined}>
      {settings.motion ? <StableGlassNav aria-label="Основные разделы" items={navItems} activeIndex={tabs.indexOf(tab)} onChange={selectTab} intensity={settings.glass?2:1}/>
        : <nav className="fallback-nav" aria-label="Основные разделы" role="tablist">{titles.map((label,index)=><button role="tab" key={label} aria-selected={tab===tabs[index]} onClick={()=>setTab(tabs[index])}>{icons[index]}<span>{label}</span></button>)}</nav>}
    </div>
  </div>;
}

class ErrorBoundary extends React.Component {
  state={failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() { return this.state.failed ? <main className="fatal"><FileText size={32}/><h1>Не удалось открыть приложение</h1><p>Попробуйте перезагрузить страницу. Сохранённые ссылки останутся в этом браузере.</p><button className="primary-button" onClick={()=>location.reload()}>Перезагрузить</button></main> : this.props.children; }
}
createRoot(window.document.getElementById('root')).render(<ErrorBoundary><App/></ErrorBoundary>);

