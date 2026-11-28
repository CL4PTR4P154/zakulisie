import React, { useEffect, useRef, useState } from 'react';
import { FileText, Maximize2, X, Minus, Plus, RefreshCw, Upload, ExternalLink } from 'lucide-react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { pdfSource } from './pdf-source.mjs';
GlobalWorkerOptions.workerSrc = workerUrl;

// Keep the previous bitmap visible until its replacement is ready. Zoom never clears a live canvas.
function PdfPage({ pdf, number, width, scrollRoot }) {
  const host = useRef(null);
  const [near, setNear] = useState(false);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root: scrollRoot.current, rootMargin: '700px' });
    observer.observe(host.current); return () => observer.disconnect();
  }, [scrollRoot]);
  useEffect(() => {
    let cancelled = false, render;
    if (!near) { host.current?.replaceChildren(); return; }
    if (width < 1) return;
    (async () => {
      try {
        const page = await pdf.getPage(number);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        setRatio(base.height / base.width);
        const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2200000 / (width * width * base.height / base.width)));
        const viewport = page.getViewport({ scale: width / base.width * scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
        canvas.setAttribute('aria-label', `Страница ${number}`); canvas.setAttribute('role', 'img');
        render = page.render({ canvasContext: canvas.getContext('2d'), viewport });
        await render.promise;
        if (!cancelled) { host.current.replaceChildren(canvas); setFailed(false); }
      } catch (e) { if (!cancelled && e.name !== 'RenderingCancelledException') setFailed(true); }
    })();
    return () => { cancelled = true; render?.cancel(); };
  }, [pdf, number, width, near]);
  return <div className="pdf-sheet" style={{ width, height: width * ratio }}>
    <div ref={host} className="pdf-canvas-host" />
    <span className="pdf-page-label">{failed ? `Не удалось отобразить страницу ${number}` : `Страница ${number}`}</span>
  </div>;
}

export default function PdfPlan({ source, expanded, onExpand, onClose, onSettings, reportState }) {
  const [pdf, setPdf] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(false);
  const [file, setFile] = useState(null), [revision, setRevision] = useState(0), [zoom, setZoom] = useState(1), [available, setAvailable] = useState(300);
  const scroller = useRef(null), input = useRef(null), close = useRef(null);
  const url = pdfSource(source);
  useEffect(() => { setFile(null); setZoom(1); }, [source]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(Math.max(1, entry.contentRect.width - 24)));
    observer.observe(scroller.current); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false, task;
    setPdf(null); setError(''); setLoading(!!(file || url));
    reportState(2, file || url ? 'loading' : 'empty');
    if (!file && !url) return;
    (async () => {
      try {
        const options = file ? { data: new Uint8Array(await file.arrayBuffer()) } : { url, withCredentials: false };
        if (cancelled) return;
        task = getDocument({ ...options, isEvalSupported: false });
        const document = await task.promise;
        if (!cancelled) { setPdf(document); setLoading(false); reportState(2, 'loaded'); }
      } catch { if (!cancelled) { setLoading(false); setError('Не удалось загрузить PDF напрямую. Сервер может требовать вход или запрещать загрузку с другого сайта. Откройте PDF в Safari, сохраните его в «Файлы» и выберите здесь.'); reportState(2, 'error'); } }
    })();
    return () => { cancelled = true; task?.destroy(); };
  }, [url, file, revision]);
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
    if (next.size > 50 * 1024 * 1024) { setError('Выберите PDF размером до 50 МБ.'); return; }
    setZoom(1); setFile(next);
  }
  return <section className={`pdf-plan ${expanded ? 'pdf-expanded' : ''}`} role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined} aria-label="План сцены PDF">
    <div className="pdf-toolbar">
      <span><FileText size={18} /> PDF {pdf ? `· ${pdf.numPages} стр.` : ''}</span>
      <div className="pdf-actions">
        <button className="icon-button" aria-label="Обновить PDF" disabled={!url && !file} onClick={() => setRevision(n => n + 1)}><RefreshCw /></button>
        <button ref={close} className="icon-button" aria-label={expanded ? 'Закрыть полный экран' : 'План сцены на весь экран'} onClick={expanded ? onClose : () => onExpand(2)}>{expanded ? <X /> : <Maximize2 />}</button>
      </div>
    </div>
    <div className="pdf-zoom" role="group" aria-label="Масштаб документа">
      <button className="icon-button" aria-label="Уменьшить документ" disabled={!pdf || zoom <= 1} onClick={() => setZoom(z => Math.max(1, z - .25))}><Minus /></button>
      <button className="pdf-fit" disabled={!pdf} onClick={() => setZoom(1)}>{zoom === 1 ? 'По ширине' : `${Math.round(zoom * 100)} %`}</button>
      <button className="icon-button" aria-label="Увеличить документ" disabled={!pdf || zoom >= 4} onClick={() => setZoom(z => Math.min(4, z + .25))}><Plus /></button>
    </div>
    <div ref={scroller} className="pdf-scroll" tabIndex={0} aria-label="Страницы плана сцены">
      {loading && <div className="pdf-message" role="status"><span className="loader" />Загружаем PDF…</div>}
      {error && <div className="pdf-message" role="alert"><FileText /><p>{error}</p>{url && <a className="text-link" href={url} target="_blank" rel="noopener noreferrer">Открыть PDF в Safari <ExternalLink size={16} /></a>}<button className="secondary-button" onClick={() => input.current.click()}><Upload size={18} />Выбрать PDF из «Файлов»</button></div>}
      {!loading && !error && !pdf && <div className="pdf-message"><FileText /><p>Добавьте ссылку на план в настройках или откройте PDF с устройства.</p><button className="secondary-button" onClick={onSettings}>Добавить ссылку</button></div>}
      {pdf && <div className="pdf-pages" style={{ width: Math.max(available + 24, available * zoom + 24) }}>{Array.from({ length: pdf.numPages }, (_, i) => <PdfPage key={i} pdf={pdf} number={i + 1} width={Math.floor(available * zoom)} scrollRoot={scroller} />)}</div>}
    </div>
    <div className="pdf-footer"><button className="text-link" onClick={() => input.current.click()}><Upload size={16} />Открыть PDF</button>{source && <a className="text-link" href={source} target="_blank" rel="noopener noreferrer">Оригинал <ExternalLink size={16} /></a>}</div>
    <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={selectFile} />
    {file && <p className="document-help">Открыт файл с устройства. Он не отправляется на сервер и не обновляется автоматически.</p>}
  </section>;
}
