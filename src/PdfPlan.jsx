import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import PlanStatusToast from './PlanStatusToast.jsx';
import { FileText, Info, Maximize2, X, Minus, Plus, RefreshCw, Upload, ExternalLink } from 'lucide-react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PLAN_MAX_BYTES } from './plan-storage.mjs';
GlobalWorkerOptions.workerSrc = workerUrl;

function openPdf(data) {
  return getDocument({ data, isEvalSupported:false });
}
export async function validatePlanPdf(blob, signal) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (signal.aborted) throw new Error('Plan refresh aborted');
  const task = openPdf(bytes);
  const abort = () => { task.destroy().catch(()=>{}); };
  signal.addEventListener('abort',abort,{once:true});
  try {
    const document = await task.promise;
    if (document.numPages < 1) throw new Error('Plan has no pages');
    await document.getPage(1);
  } finally {
    signal.removeEventListener('abort',abort);
    await task.destroy().catch(()=>{});
  }
}

// Keep the previous bitmap visible until its replacement is ready. Zoom never clears a live canvas.
function PdfPage({ pdf, number, width, scrollRoot }) {
  const host = useRef(null);
  const [near, setNear] = useState(false);
  const [renderWidth, setRenderWidth] = useState(width);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root: scrollRoot.current, rootMargin: '700px' });
    observer.observe(host.current); return () => observer.disconnect();
  }, [scrollRoot]);
  useEffect(() => {
    const timer = setTimeout(() => setRenderWidth(width), 100);
    return () => clearTimeout(timer);
  }, [width]);
  useEffect(() => {
    let cancelled = false, render;
    if (!near) { host.current?.replaceChildren(); return; }
    if (renderWidth < 1) return;
    (async () => {
      try {
        const page = await pdf.getPage(number);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        setRatio(base.height / base.width);
        const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2200000 / (renderWidth * renderWidth * base.height / base.width)));
        const viewport = page.getViewport({ scale: renderWidth / base.width * scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
        canvas.setAttribute('aria-label', `Страница ${number}`); canvas.setAttribute('role', 'img');
        render = page.render({ canvasContext: canvas.getContext('2d'), viewport });
        await render.promise;
        if (!cancelled) { host.current.replaceChildren(canvas); setFailed(false); }
      } catch (e) { if (!cancelled && e.name !== 'RenderingCancelledException') setFailed(true); }
    })();
    return () => { cancelled = true; render?.cancel(); };
  }, [pdf, number, renderWidth, near]);
  return <div className="pdf-sheet" style={{ width, height: width * ratio }}>
    <div ref={host} className="pdf-canvas-host" />
    <span className="pdf-page-label">{failed ? `Не удалось отобразить страницу ${number}` : `Страница ${number}`}</span>
  </div>;
}

export default function PdfPlan({ source, plan, toastHost, expanded, onExpand, onClose, onSettings }) {
  const [loaded, setLoaded] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(false);
  const [file, setFile] = useState(null), [zoom, setZoom] = useState(1), [available, setAvailable] = useState(300);
  const [statusRequest, showStatus] = useState(0);
  const scroller = useRef(null), input = useRef(null), close = useRef(null);
  const { url, record, phase, saved, refresh } = plan;
  const blob = file ?? record?.blob;
  const pdf = loaded?.pdf;
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(Math.max(1, entry.contentRect.width - 24)));
    observer.observe(scroller.current); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false, task, promoted = false;
    setError(''); setLoading(!!blob);
    if (!blob) { setLoaded(null); return; }
    (async () => {
      try {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        if (cancelled) return;
        task = openPdf(bytes);
        const pdf = await task.promise;
        if (!cancelled) { promoted = true; setLoaded({pdf, task}); setLoading(false); }
      } catch {
        if (!cancelled) { setLoading(false); setError('Не удалось открыть PDF. Попробуйте выбрать другой файл или обновить план по ссылке.'); }
      }
    })();
    return () => { cancelled = true; if (!promoted) task?.destroy().catch(()=>{}); };
  }, [blob]);
  // Keep the currently rendered PDF available until its replacement has opened.
  useEffect(() => () => { loaded?.task.destroy().catch(()=>{}); },[loaded]);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.activeElement; close.current?.focus();
    const escape = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => { window.removeEventListener('keydown', escape); previous?.focus?.(); };
  }, [expanded]);
  function selectFile(e) {
    const next = e.target.files?.[0]; e.target.value = '';
    if (!next) return;
    if (next.size > PLAN_MAX_BYTES) { setError('Выберите PDF размером до 50 МБ.'); return; }
    setZoom(1); setFile(next);
  }
  const statusToast = !file && url && <PlanStatusToast phase={phase} record={record} saved={saved} request={statusRequest} expanded={expanded}/>;
  const caption = <><FileText size={18}/><span>PDF {pdf ? `· ${pdf.numPages} стр.` : ''}</span></>;
  return <section className={`pdf-plan ${expanded ? 'pdf-expanded' : ''}`} role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined} aria-label="План сцены PDF">
    <div className="pdf-toolbar">
      {!file && url
        ? <button type="button" className="pdf-status-trigger" aria-label="Последнее обновление PDF" title="Последнее обновление PDF" onClick={()=>showStatus(n=>n+1)}>{caption}<Info size={13} aria-hidden="true"/></button>
        : <span>{caption}</span>}
      <div className="pdf-actions">
        <button className="icon-button" aria-label="Обновить PDF" disabled={!url || phase === 'offline' || phase === 'reading' || phase === 'refreshing'} onClick={refresh}><RefreshCw /></button>
        <button ref={close} className="icon-button" aria-label={expanded ? 'Закрыть полный экран' : 'План сцены на весь экран'} onClick={expanded ? onClose : () => onExpand(2)}>{expanded ? <X /> : <Maximize2 />}</button>
      </div>
    </div>
    <div className="pdf-zoom" role="group" aria-label="Масштаб документа">
      <div className="pdf-zoom-meta"><label htmlFor="plan-scale">Масштаб</label><span className="pdf-zoom-value" aria-hidden="true">{Math.round(zoom * 100)} %</span><button className="pdf-fit" type="button" disabled={!pdf || zoom === 1} onClick={() => setZoom(1)}>По ширине</button></div>
      <div className="pdf-scale-row">
        <button className="icon-button" type="button" aria-label="Уменьшить документ" disabled={!pdf || zoom <= 1} onClick={() => setZoom(z => Math.max(100, Math.round(z * 100) - 25) / 100)}><Minus /></button>
        <input id="plan-scale" className="pdf-scale-input" type="range" min="100" max="400" step="5" value={Math.round(zoom * 100)} disabled={!pdf}
          aria-valuetext={`${Math.round(zoom * 100)} процентов`} style={{ '--zoom-progress': `${(zoom - 1) / 3 * 100}%` }}
          onChange={event => setZoom(event.currentTarget.valueAsNumber / 100)} />
        <button className="icon-button" type="button" aria-label="Увеличить документ" disabled={!pdf || zoom >= 4} onClick={() => setZoom(z => Math.min(400, Math.round(z * 100) + 25) / 100)}><Plus /></button>
      </div>
    </div>
    <div ref={scroller} className="pdf-scroll" tabIndex={0} aria-label="Страницы плана сцены">
      {!pdf && (loading || !file && (phase === 'reading' || phase === 'refreshing')) && <div className="pdf-message" role="status"><span className="loader" />Загружаем PDF…</div>}
      {error && <div className="pdf-message" role="alert"><FileText /><p>{error}</p><button className="secondary-button" onClick={() => input.current.click()}><Upload size={18} />Выбрать PDF из «Файлов»</button></div>}
      {!loading && !error && !pdf && !file && phase === 'failed' && <div className="pdf-message" role="alert"><FileText /><p>Не удалось загрузить план. Проверьте ссылку или откройте PDF в Safari и сохраните его в «Файлы».</p><a className="text-link" href={url} target="_blank" rel="noopener noreferrer">Открыть PDF в Safari <ExternalLink size={16} /></a></div>}
      {!loading && !error && !pdf && !file && phase === 'offline' && <div className="pdf-message"><FileText /><p>План загрузится, когда вернётся интернет.</p><button className="secondary-button" onClick={() => input.current.click()}><Upload size={18} />Выбрать PDF из «Файлов»</button></div>}
      {!loading && !error && !pdf && !file && phase === 'empty' && <div className="pdf-message"><FileText /><p>Добавьте ссылку на план в настройках или откройте PDF с устройства.</p><button className="secondary-button" onClick={onSettings}>Добавить ссылку</button></div>}
      {pdf && <div className="pdf-pages" style={{ width: Math.max(available + 24, available * zoom + 24) }}>{Array.from({ length: pdf.numPages }, (_, i) => <PdfPage key={i} pdf={pdf} number={i + 1} width={Math.floor(available * zoom)} scrollRoot={scroller} />)}</div>}
    </div>
    <div className="pdf-footer"><button className="text-link" onClick={() => input.current.click()}><Upload size={16} />Открыть PDF</button>{file && url && <button className="text-link" onClick={() => {setFile(null);setZoom(1);}}>К плану по ссылке</button>}{source && <a className="text-link" href={source} target="_blank" rel="noopener noreferrer">Оригинал <ExternalLink size={16} /></a>}</div>
    <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={selectFile} />
    {statusToast && (expanded ? statusToast : toastHost.current && createPortal(statusToast,toastHost.current))}
    {file && <p className="document-help">Открыт файл с устройства. Он не отправляется на сервер и не обновляется автоматически.</p>}
  </section>;
}
