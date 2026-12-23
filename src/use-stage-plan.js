import { useEffect, useRef, useState } from 'react';
import { pdfSource } from './pdf-source.mjs';
import { fetchPlanBlob, readPlanCopy, samePlanCopy, writePlanCopy } from './plan-storage.mjs';

export function useStagePlan(source, online) {
  const url = pdfSource(source);
  const [snapshot, setSnapshot] = useState(null);
  const [activity, setActivity] = useState(null);
  const [revision, retry] = useState(0);
  const current = useRef(null);

  useEffect(() => {
    let cancelled = false;
    current.current = null;
    readPlanCopy(url).then(record => {
      if (cancelled) return;
      current.current = {url, record, saved:!!record};
      setSnapshot(current.current);
    }).catch(() => {
      if (cancelled) return;
      current.current = {url, record:null, saved:false};
      setSnapshot(current.current);
    });
    return () => { cancelled = true; };
  },[url]);

  const ready = snapshot?.url === url;
  useEffect(() => {
    if (!url || !ready || !online) return;
    let cancelled = false;
    const controller = new AbortController();
    let deadline;
    setActivity({url, phase:'refreshing'});
    // Paint the cached app and let its other controls start before downloading the plan.
    const start = setTimeout(async () => {
      deadline = setTimeout(() => controller.abort(),45000);
      try {
        const blob = await fetchPlanBlob(url, controller.signal);
        const previous = current.current;
        let record = previous.record;
        if (!(await samePlanCopy(record?.blob, blob))) {
          const { validatePlanPdf } = await import('./PdfPlan.jsx');
          await validatePlanPdf(blob, controller.signal);
          record = { url, blob, updatedAt:Date.now() };
        }
        if (cancelled || controller.signal.aborted) {
          if (!cancelled) setActivity({url, phase:'failed'});
          return;
        }
        let saved = record === previous.record && previous.saved;
        if (!saved) {
          try { await writePlanCopy(record); saved = true; } catch {}
        }
        if (cancelled) return;
        current.current = {url, record, saved};
        setSnapshot(current.current);
        setActivity({url, phase:'ready'});
      } catch {
        if (!cancelled) setActivity({url, phase:'failed'});
      } finally { clearTimeout(deadline); }
    },350);
    return () => { cancelled = true; clearTimeout(start); clearTimeout(deadline); controller.abort(); };
  },[url,ready,online,revision]);

  return {
    url, record:ready ? snapshot.record : null, saved:ready && snapshot.saved,
    phase:!url ? 'empty' : !ready ? 'reading' : !online ? 'offline' :
      activity?.url === url ? activity.phase : 'refreshing',
    refresh:() => retry(n=>n+1),
  };
}
