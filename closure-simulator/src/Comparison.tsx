import { useMemo, useState, type ReactNode } from 'react';
import { Marker } from 'maplibre-gl';
import { type MapModule, entry } from './map/module';
import { MapStage, useBasemapOff } from './map/stage';
import { useJson } from './useJson';
import './comparison.css';

type Hour = {model:number; days:number; observed:{median:number;min:number;max:number}|null};
type Site = {id:string;name:string;lon:number;lat:number;hours:Hour[]};
type Card = {from:string;to:string;weekdays:number;minDays:number;runId:string;sites:Site[]};
const number = new Intl.NumberFormat('cs-CZ',{maximumFractionDigits:1});
const signed = new Intl.NumberFormat('cs-CZ',{maximumFractionDigits:1,signDisplay:'exceptZero'});
const label = (h:number) => String(h).padStart(2,'0') + ':00';
const stamp = (s:string) => new Intl.DateTimeFormat('cs-CZ',{timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
function band(h:Hour) {
  return !h.observed ? 'unknown' : h.model < h.observed.min ? 'low' : h.model > h.observed.max ? 'high' : 'within';
}
const meaning = {unknown:'Málo dat',low:'Pod rozsahem',high:'Nad rozsahem',within:'V rozsahu'};

type CounterState = {hour:number;selected:string;pick:(id:string)=>void;offline:boolean};
/** One pin per counter with the model's deviation from the observed median in the chosen hour. */
function counterModule(sites:Site[]):MapModule<CounterState> {
  const markers = new Map<string,HTMLButtonElement>();
  let pick = (_:string) => {};
  return {
    id:'counters',
    mount(map) {
      const added = sites.map(s => {
        const b=document.createElement('button');
        b.className='compare-pin'; b.type='button';
        b.addEventListener('click',()=>pick(s.id));
        markers.set(s.id,b);
        return new Marker({element:b}).setLngLat([s.lon,s.lat]).addTo(map);
      });
      return ()=>{markers.clear();added.forEach(m=>m.remove());};
    },
    apply(_,{hour,selected,pick:onPick}) {
      pick=onPick;
      for(const s of sites) {
        const b=markers.get(s.id)!;
        const h=s.hours[hour];
        b.dataset.band=band(h);
        b.textContent=h.observed?signed.format(h.model-h.observed.median):'—';
        b.title=s.name+' · '+meaning[band(h)];
        b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(selected===s.id));
      }
    },
    legend:({offline})=><div className="map-card compare-key"><b>Model − medián měření · voz/h</b>
      <span><i data-band="low"/>Pod rozsahem <i data-band="high"/>Nad rozsahem</span>
      <span><i data-band="within"/>V rozsahu <i data-band="unknown"/>Málo dat</span>
      {offline && <small>Bez podkladové mapy</small>}
    </div>,
  };
}

function CounterMap({sites,hour,selected,pick}:{sites:Site[];hour:number;selected:string;pick:(id:string)=>void}) {
  const offline=useBasemapOff();
  const module=useMemo(()=>counterModule(sites),[sites]);
  const view=useMemo(()=>({id:'comparison',label:'Odchylka modelu na sčítačích',bounds:sites.map(s=>[s.lon,s.lat] as [number,number])}),[sites]);
  return <MapStage view={view} modules={[entry(module,{hour,selected,pick,offline})]}/>;
}

export function Comparison({tabs}:{tabs:ReactNode}) {
  const [data,error]=useJson<Card>('count-comparison.json');
  const [hour,setHour]=useState(7);
  const [id,setId]=useState('');
  if(!data || !data.sites.length) return <aside id="panel" className="block">{tabs}<p role="status">{error?'Porovnání nelze načíst. Spusťte npm run compare.':data?'Žádné vhodné profily.':'Načítám porovnání…'}</p></aside>;
  const site=data.sites.find(s=>s.id===id)??data.sites[0], h=site.hours[hour], o=h.observed;
  const valid=data.sites.map(s=>s.hours[hour]).filter(v=>v.observed);
  const mae=valid.length?valid.reduce((sum,v)=>sum+Math.abs(v.model-v.observed!.median),0)/valid.length:null;
  return <>
    <main id="stage"><CounterMap sites={data.sites} hour={hour} selected={site.id} pick={setId}/></main>
    <aside id="panel" aria-label="Porovnání intenzit">
      <header className="masthead">{tabs}<p className="eyebrow">EnCLOD · vývojová data</p><h1>Model vs. měření</h1></header>
      <section className="block">
        <div className="block-head"><label htmlFor="compare-hour">Pracovní den</label><output htmlFor="compare-hour" className="value">{label(hour)}–{label(hour+1)}</output></div>
        <input id="compare-hour" type="range" min="0" max="23" value={hour} aria-label="Porovnávaná hodina" aria-valuetext={label(hour)} onChange={e=>setHour(+e.target.value)}/>
        <p className="note">{stamp(data.from)} – {stamp(data.to)} · místní čas</p>
      </section>
      <section className="block" aria-label="Detail sčítače">
        <label htmlFor="compare-site">Sčítač</label>
        <select id="compare-site" value={site.id} onChange={e=>setId(e.target.value)}>{data.sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <div className="kpis">
          <div className="kpi"><div className="kpi-label">Model</div><div className="kpi-value">{number.format(h.model)}</div></div>
          <div className="kpi"><div className="kpi-label">Medián měření</div><div className="kpi-value">{o?number.format(o.median):'—'}</div></div>
          <div className="kpi"><div className="kpi-label">Rozdíl</div><div className="kpi-value">{o?signed.format(h.model-o.median):'—'}</div></div>
        </div>
        <p className="note">Vozidla za hodinu · součet obou směrů</p>
        <p>{o?'Rozsah měření: '+number.format(o.min)+'–'+number.format(o.max)+' voz/h.':'Málo dat pro porovnání.'} Úplné hodiny: {h.days}/{data.weekdays}.</p>
      </section>
      <section className="block"><h2>Souhrn za hodinu</h2>
        <p>Srovnatelné profily: {valid.length}/{data.sites.length}. Průměrná absolutní odchylka: <b>{mae===null?'—':number.format(mae)+' voz/h'}</b>.</p>
        <p className="note">Minimum: {data.minDays} pracovních dní se všemi čtyřmi čtvrthodinami. Chybějící měření není nula.</p>
      </section>
      <details className="block disclosure"><summary>Co srovnání říká</summary><p>Modelové vjezdy na hrany sítě proti průjezdům na spárovaném profilu.
        Rozsah je denní minimum a maximum, nikoli interval spolehlivosti. Sčítače měří vozidla, model používá poptávku osobních aut.
        Profily přispívají k dennímu průběhu poptávky: jde o diagnostiku, ne nezávislé ověření kolon či uzavírek. Vyhrazené senzory nejsou zahrnuty.</p>
        <p className="note">Běh: {data.runId}</p></details>
    </aside>
  </>;
}
