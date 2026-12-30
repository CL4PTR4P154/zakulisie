import React from 'react';
import { Smartphone, Share, SquarePlus, Lock, RotateCw, ChevronRight } from 'lucide-react';
import './install-guide.css';

function SafariIllustration() {
  return <div className="install-art install-art--safari" aria-hidden="true">
    <div className="install-safari-bar"><b>АА</b><Lock size={10}/><RotateCw size={12}/></div>
    <div className="install-share-symbol"><Share size={25}/></div>
  </div>;
}
function HomeIllustration() {
  return <div className="install-art install-art--home" aria-hidden="true">
    <div className="install-placeholder"><i/><span/></div>
    <div className="install-home-row"><SquarePlus size={19}/><span>На экран<br/>«Домой»</span><ChevronRight size={10}/></div>
    <div className="install-placeholder"><i/><span/></div>
  </div>;
}
function ConfirmIllustration() {
  return <div className="install-art install-art--confirm" aria-hidden="true">
    <div className="install-confirm-window">
      <div className="install-confirm-actions"><span>Отменить</span><b>Добавить</b></div>
      <div className="install-confirm-row"><span>Открыть как<br/>веб-приложение</span><span className="install-mini-switch"/></div>
    </div>
  </div>;
}

const steps = [
  {Art:SafariIllustration, title:'Откройте Backstage в Safari', text:'Нажмите «Поделиться» в меню Safari.'},
  {Art:HomeIllustration, title:'На экран «Домой»', text:'Выберите этот пункт в меню.'},
  {Art:ConfirmIllustration, title:'Нажмите «Добавить»', text:'Включите «Открыть как веб-приложение», если есть переключатель.'},
];

export default function InstallGuide() {
  return <section className="install-guide" aria-labelledby="install-guide-title">
    <h3 id="install-guide-title"><Smartphone size={21} aria-hidden="true"/>Установка на iPhone</h3>
    <ol className="install-steps">
      {steps.map(({Art,title,text},i)=><li className="install-step" key={title}>
        <Art/>
        <div className="install-step-content">
          <span className="install-step-number" aria-hidden="true">{i+1}</span>
          <div className="install-step-text"><strong>{title}</strong><p>{text}</p></div>
        </div>
      </li>)}
    </ol>
  </section>;
}
