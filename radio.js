import {initWarnings} from './alarme.js';
import {$,all,set} from './ui.js';
const channels={Studio:'Studio',Warnungen:'Warnungen',Natur:'Natur & Meer',Musik:'Musik',Festivals:'Festivals & Partys',IT:'IT & KI',Nachrichten:'Nachrichten',Politik:'Politik',Surfen:'Surfen',Inline:'Aggressive Inline',Skateboard:'Skateboarding'};
const links={
 Warnungen:[['DWD','https://www.wettergefahren.de/'],['NWS Hawaiʻi','https://www.weather.gov/hfo/'],['Tsunami','https://www.tsunami.gov/'],['Hurrikane','https://www.nhc.noaa.gov/'],['GDACS','https://www.gdacs.org/']],
 Natur:[['Sea-Watch','https://sea-watch.org/news/'],['Greenpeace','https://www.greenpeace.org/international/'],['PETA','https://www.peta.de/'],['Oceana','https://oceana.org/'],['Surfrider','https://www.surfrider.org/']],
 Festivals:[['Goabase · Termine','https://www.goabase.net/'],['Festivals United','https://www.festivalsunited.com/'],['Free Parties · Forum','https://www.reddit.com/r/freeparties/']],
 Studio:[['Projekt auf GitHub','https://github.com/annoonna/Chrono-Scale-Studio']],
 Musik:[['VCV Rack Community','https://community.vcvrack.com/'],['KVR Audio','https://www.kvraudio.com/forum/'],['LinuxMusicians','https://linuxmusicians.com/']],
 IT:[['Rust-Forum','https://users.rust-lang.org/'],['Hacker News','https://news.ycombinator.com/']],
 Nachrichten:[['Tagesschau','https://www.tagesschau.de/'],['Deutschlandfunk','https://www.deutschlandfunk.de/']],
 Politik:[['Bundestag','https://www.bundestag.de/'],['Europäisches Parlament','https://www.europarl.europa.eu/news/de/']],
 Surfen:[['Surf-Community','https://www.reddit.com/r/surfing/'],['Surfline','https://www.surfline.com/']],
 Inline:[['Aggressive Inline · Forum','https://www.reddit.com/r/AggressiveInline/'],['Be-Mag','https://be-mag.com/']],
 Skateboard:[['Skateboarding · Forum','https://www.reddit.com/r/skateboarding/'],['Jenkem','https://www.jenkemmag.com/home/']]
};
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const external=(u,t)=>{const a=node('a',t);a.href=u;a.rel='noopener noreferrer';a.target='_blank';return a};
const date=d=>d.length===10?d.split('-').reverse().join('.'):new Date(d).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'});
const get=async url=>{
 const r=await fetch(url,{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(14500)});
 if(!r.ok)throw Error();return r.json()
};
function when(x){
 if(x.period)return x.period;
 if(x.zone)return (Date.parse(x.date)<Date.now()?'Seit ':'')+new Date(x.date).toLocaleString('de-DE',{timeZone:x.zone,dateStyle:'short',timeStyle:'short'});
 if(x.place)return [...new Set([x.date,x.end])].map(v=>v.split('-').reverse().join('.')).join(' – ');
 return date(x.date)
}
const eventText=x=>x.title+' · '+x.place+(x.acts?(x.zone?' · Laut Community ':' · Line-up (Auszug) ')+x.acts:x.host?' · Veranstalter '+x.host:' · Line-up beim Veranstalter');
const live=location.hostname==='chronoscalestudio.github.io';
const feedUrl=live?'https://raw.githubusercontent.com/chronoscalestudio/chronoscalestudio.github.io/main/assets/nachrichten.json':'./assets/nachrichten.json';
const valid=x=>x&&Object.hasOwn(channels,x.channel)&&x.channel!=='Studio'&&typeof x.title==='string'&&typeof x.url==='string'&&/^https:\/\/[a-z\d.-]+\//i.test(x.url)&&Number.isFinite(Date.parse(x.date));
export function radio(play){
 let channel='Studio',studio=[],festivals=[],feed={items:[],failures:[]},items=[],i=0,n=4,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,busy=false,error=false;
 const tuner=$('#tuner'),sub=$('#subtopic'),pause=$('#pauseStories'),ticker=$('#headline');
 const alerts=initWarnings(()=>{if(channel==='Warnungen')render()});
 const time=()=>$('#wallClock').textContent=new Date().toLocaleTimeString('de-DE');
 time();setInterval(time,1000);
 function destination(x,t){
  if(x.url)return external(x.url,t);
  if(['downloads','tutorials'].includes(x.target)){const a=node('a',t);a.href='#'+x.target;return a}
  const b=node('button',t);b.onclick=()=>play(x.target);return b
 }
 function headline(d=0){
  if(!items.length){ticker.textContent=channel==='Warnungen'?'Kein Eintrag · keine Entwarnung':'Zurzeit keine Meldung';return}
  i=(i+d+items.length)%items.length;
  const x=items[i],title=x.period?x.source+' · '+x.title+' · '+x.period:x.place?when(x)+' · '+eventText(x):x.url?date(x.date)+' · '+x.source+' — '+x.title:x.title;
  const a=destination(x,title);a.title=title;ticker.replaceChildren(a)
 }
 function list(){
  const target=$('#stories');target.replaceChildren();
  for(const [j,x] of items.slice(0,n).entries()){
   const row=destination(x,'');
   const label=x.period?x.source:x.place?(x.zone?'Goabase · '+x.kind+' · ungeprüft':'Offizielle Seite') : x.url?x.topic+' · '+x.source+(x.author?' / '+x.author:''):'ChronoScaleStudio';
   row.append(node('span',x.url?when(x):String(j+1).padStart(2,'0')),node('strong',x.place?eventText(x):x.title),node('small',label),node('i',x.url?'↗':'→'));
   target.append(row);
  }
  if(!items.length)target.textContent=channel==='Warnungen'?'Keine passenden Daten. Bitte prüfe die amtlichen Portale.':'Hier sind momentan keine Meldungen verfügbar.';
  $('#moreNews').hidden=n>=items.length;$('#moreNews').textContent='Mehr anzeigen ('+n+' von '+items.length+') ↓'
 }
 function render(){
  const local=channel==='Studio',data=local?studio:feed.items.filter(x=>x.channel===channel);
  const emergency=channel==='Warnungen';$('#warnBoard').hidden=!emergency;
  const festival=channel==='Festivals';
  $('#agenda').hidden=!festival;
  if(festival){
   data.push(...festivals);
   for(let j=0;j<data.length;j++)if(data[j].kind==='Festival')data[j]={...data[j],topic:'Community-Festivals'};
   data.sort((a,b)=>a.place&&b.place?a.date.localeCompare(b.date):a.place?-1:b.place?1:0);
  }
  const topics=[...new Set(data.map(x=>x.topic).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de')),previous=sub.value;
  sub.replaceChildren(new Option(festival?'Highlights & Termine':'Alle Themen',''),...topics.map(t=>new Option(t,t)));
  sub.hidden=emergency||topics.length<2;
  if(topics.includes(previous))sub.value=previous;
  items=emergency?alerts.items(data):data.filter(x=>!sub.value||x.topic===sub.value);
  if(festival){
   const q=$('#eventQuery').value.trim().toLowerCase(),from=$('#eventFrom').value;
   const kind=$('#eventKind'),old=kind.value,kinds=[...new Set(data.filter(x=>x.place).map(x=>x.kind||'Festival'))].sort();
   kind.replaceChildren(new Option('Alle Events',''),...kinds.map(t=>new Option(t,t)));
   if(kinds.includes(old))kind.value=old;
   kind.disabled=sub.value==='Festival-News';
   items=items.filter(x=>{
    if(!x.place)return (!kind.value||kind.disabled)&&!from&&x.title.toLowerCase().includes(q);
    if(kind.value&&kind.value!==(x.kind||'Festival'))return false;
    const start=x.zone?new Date(x.date).toLocaleDateString('sv-SE',{timeZone:x.zone}):x.date;
    const end=Date.parse(x.zone?x.end:x.end+'T23:59:59Z');
    return end>Date.now()&&start>=from&&eventText(x).toLowerCase().includes(q);
   })
  }
  if(festival&&!sub.value&&!$('#eventKind').value&&!$('#eventQuery').value&&!$('#eventFrom').value){
   const pool=['Festivalkalender','Partys','Festival-News','Community-Festivals'].map(k=>items.filter(x=>x.topic===k));
   for(const pos of [1,3]){const group=pool[pos];pool[pos]=[...group.filter(x=>Date.parse(x.date)>=Date.now()),...group.filter(x=>Date.parse(x.date)<Date.now())]}
   items=[];while(pool.some(g=>g.length))for(const group of pool)if(group.length)items.push(group.shift())
  }
  i=0;n=4;headline();list();
  $('#asof').textContent=local?'Aus dem Studio · Version 0.0.23.102, Zwischenstand 29':
    (feed.updated?(emergency?'GDACS-Ausgabe vom ':'Ausgabe vom ')+date(feed.updated)+' · Ortszeit':'Noch keine Ausgabe')+
    (busy?' · Abruf läuft …':error?' · Offline oder Abruf fehlgeschlagen':'')+
    (feed.failures.length?' · Letzter Abruf unvollständig ('+feed.failures.join(', ')+')':'');
  $('#reloadNews').hidden=local;$('#reloadNews').disabled=busy;
  $('#sources').replaceChildren(...links[channel].map(([t,u])=>external(u,t+' ↗')));
  if(festival)$('#sources').append(external('https://creativecommons.org/licenses/by-sa/2.0/','Goabase · Terminauswahl CC BY-SA 2.0'));
  if(!local)$('#sources').append(node('span','Schlagzeilen der jeweiligen Medien · DE / EN'))
 }
 async function refresh(){
  if(busy)return;busy=true;render();
  try{
   const json=await get(feedUrl);
   if(!Array.isArray(json.items)||!Number.isFinite(Date.parse(json.updated)))throw Error();
   if(!feed.updated||json.updated>=feed.updated)feed={...json,items:json.items.filter(valid),failures:Array.isArray(json.failures)?json.failures:[]};
   error=false;
  }catch{error=true}finally{busy=false;render()}
 }
 function choose(k){
  channel=k;tuner.value=k;sub.value='';
  all('#channels button').forEach(b=>b.setAttribute('aria-pressed',String(b.value===channel)));
  render();if(k==='Warnungen'&&alerts.due())alerts.reload();if(k!=='Studio'&&(live||!feed.updated))refresh()
 }
 tuner.replaceChildren();
 for(const [id,title] of Object.entries(channels)){
  const b=node('button',title);b.value=id;b.onclick=()=>choose(id);$('#channels').append(b);
  tuner.add(new Option(title,id))
 }
 tuner.onchange=()=>choose(tuner.value);sub.onchange=render;
 $('#surfNews').onclick=()=>choose('Surfen');
 $('#moreNews').onclick=()=>{n+=6;list()};
 $('#reloadNews').onclick=()=>{if(channel==='Warnungen')alerts.reload();refresh()};
 const toggle=()=>set(pause,paused?'play':'pause',paused?'Ticker starten':'Ticker pausieren');
 pause.onclick=()=>{paused=!paused;toggle()};toggle();
 $('#backStory').onclick=()=>headline(-1);$('#nextStory').onclick=()=>headline(1);
 $('#eventKind').onchange=render;$('#eventQuery').oninput=render;$('#eventFrom').onchange=render;
 $('#clearQuery').onclick=()=>{$('#eventKind').value='';$('#eventQuery').value='';$('#eventFrom').value='';sub.value='';render()};
 get('./assets/festivals.json').then(data=>{festivals=data.filter(valid);if(channel==='Festivals')render()}).catch(()=>{});
 function jumpFestivals(){
  const id=({'#festivals':'Festivals','#warnungen':'Warnungen','#natur':'Natur'})[location.hash];if(!id)return;
  choose(id);$('#news').scrollIntoView({behavior:'instant'})
 }
 all('a[href="#festivals"],a[href="#warnungen"]').forEach(a=>a.addEventListener('click',()=>{if(location.hash===a.hash)jumpFestivals()}));
 window.addEventListener('hashchange',jumpFestivals);
 document.addEventListener('click',e=>{if(e.target.closest('#coastAlerts a[href="#warnungen"]')&&location.hash==='#warnungen')jumpFestivals()});
 choose(channel);
 jumpFestivals();
 get('./assets/studio.json').then(data=>{studio=data;if(channel==='Studio')render()}).catch(()=>{studio=[{title:'Alle Tutorials ansehen',target:'tutorials'}];render()});
 get('./assets/nachrichten.json').then(data=>{if(!feed.updated||feed.updated<data.updated){feed={...data,items:data.items.filter(valid)};if(channel!=='Studio')render()}}).catch(()=>{});
 function check(){
  if(channel!=='Warnungen'||document.hidden)return;
  if(alerts.due())alerts.reload();
  else if(items.some(x=>x.expires<=Date.now()))render()
 }
 setInterval(check,5000);document.addEventListener('visibilitychange',check);
 setInterval(()=>{if(!paused&&!document.hidden&&!$('.dial').matches(':hover,:focus-within')&&!$('#modal').open)headline(1)},8500);
 setInterval(()=>{if(channel!=='Studio'&&!document.hidden&&live)refresh();else if(channel==='Festivals')render()},900000)
}
