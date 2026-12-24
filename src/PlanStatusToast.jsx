import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Clock3, RefreshCw, WifiOff } from 'lucide-react';

const format = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', year:'numeric'});

export default function PlanStatusToast({ phase, record, saved, request, expanded }) {
  const [visible, setVisible] = useState(false);
  const updatedAt = record?.updatedAt;
  const hasCopy = updatedAt != null;
  const checking = phase === 'refreshing';
  const failure = phase === 'failed';
  const offline = phase === 'offline';
  const notSaved = hasCopy && !saved;
  const showAutomatically = checking || failure || hasCopy;
  const title = checking ? 'Проверяем новую версию…' : failure ? 'Не удалось обновить план' :
    offline && hasCopy ? 'Офлайн-копия плана' : hasCopy ? 'Последнее обновление' :
    phase === 'reading' ? 'Проверяем сохранённую копию…' : 'Копии на устройстве пока нет';
  const Icon = checking ? RefreshCw : failure || notSaved ? AlertCircle : offline ? WifiOff : hasCopy ? Check : Clock3;
  const tone = checking ? 'working' : failure || notSaved ? 'warning' : offline ? 'offline' : 'ready';
  useEffect(() => {
    if (!showAutomatically && !request) { setVisible(false); return; }
    let second, timer;
    // Leave one painted frame for the rise-in transition, including on first open.
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => {
      setVisible(true);
      if (!checking) timer = setTimeout(() => setVisible(false),4400);
    }); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); clearTimeout(timer); };
  },[phase,updatedAt,saved,request,checking,showAutomatically]);

  return <div className="plan-status-toast" data-visible={visible} data-tone={tone} data-expanded={expanded || undefined}>
    <span className="plan-status-badge" aria-hidden="true"><Icon size={16}/></span>
    <div className="plan-status-copy" role="status" aria-atomic="true" aria-hidden={!visible}
      data-text-state={tone}>
      <strong>{title}</strong>
      {hasCopy && <span>{failure ? 'Прежняя копия · ' : checking ? 'Последняя копия · ' : ''}<time dateTime={new Date(updatedAt).toISOString()}>{format.format(updatedAt)}</time></span>}
      {notSaved && !checking && <span>Не сохранено для просмотра без сети</span>}
    </div>
    {checking && <span className="plan-status-progress" aria-hidden="true"/>}
  </div>;
}
