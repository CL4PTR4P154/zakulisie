import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Clock3, RefreshCw, WifiOff } from 'lucide-react';

const format = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', year:'numeric'});

export default function PlanStatusToast({ phase, record, saved, request, expanded }) {
  const [visible, setVisible] = useState(false);
  const [fresh, setFresh] = useState(false);
  const beforeCheck = useRef(undefined);
  const updatedAt = record?.updatedAt;
  const hasCopy = updatedAt != null;
  const checking = phase === 'refreshing';
  const failure = phase === 'failed';
  const offline = phase === 'offline';
  const notSaved = hasCopy && !saved;
  const complete = phase === 'ready' && hasCopy && saved;
  const showAutomatically = checking || failure || hasCopy;
  const title = checking ? 'Проверяем новую версию…' : failure ? 'Не удалось обновить план' :
    offline && hasCopy ? 'Офлайн-копия плана' : hasCopy ? 'Последнее обновление' :
    phase === 'reading' ? 'Проверяем сохранённую копию…' : 'Копии на устройстве пока нет';
  const Icon = failure || notSaved ? AlertCircle : offline ? WifiOff : hasCopy ? Check : Clock3;
  const tone = checking ? 'working' : failure || notSaved ? 'warning' : offline ? 'offline' : 'ready';

  // An unchanged PDF still completes the check, but must not be called a new update.
  useEffect(() => {
    if (checking) {
      if (beforeCheck.current === undefined) beforeCheck.current = updatedAt ?? null;
      setFresh(false);
    } else {
      if (beforeCheck.current !== undefined) {
        setFresh(complete && beforeCheck.current !== updatedAt);
        beforeCheck.current = undefined;
      } else if (!complete) setFresh(false);
    }
  },[checking,complete,updatedAt]);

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
    <span className="plan-status-badge" aria-hidden="true">
      <span className="plan-status-rotor"><RefreshCw size={17}/></span>
      <span className="plan-status-result-icon" data-checked={complete || undefined}>
        <Icon size={16}/>
      </span>
    </span>
    <div className="plan-status-copy" role="status" aria-atomic="true" aria-hidden={!visible}
      data-text-state={tone}>
      <strong key={tone+'-title'}>{title}</strong>
      {hasCopy && <span key={tone+'-date'} className="plan-status-date">{failure ? 'Прежняя копия · ' : checking ? 'Последняя копия · ' : ''}<time dateTime={new Date(updatedAt).toISOString()}>{format.format(updatedAt)}</time></span>}
      {notSaved && !checking && <span className="plan-status-extra">Не сохранено для просмотра без сети</span>}
      {(checking || complete) && <span className="plan-status-chip" key={tone+'-chip'} aria-hidden="true">
        {checking ? <><i/>В процессе…</> : <><Check size={11}/>{fresh ? 'Обновлено' : 'Актуально'}</>}
      </span>}
    </div>
    <span className="plan-status-progress" aria-hidden="true"/>
  </div>;
}
