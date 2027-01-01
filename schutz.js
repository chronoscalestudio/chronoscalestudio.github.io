const $=s=>document.querySelector(s);
const create=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
const link=(text,url)=>{const a=create('a',text+' ↗');a.href=url;a.rel='noopener noreferrer';a.target='_blank';return a};
const DE='Europe/Berlin',HI='Pacific/Honolulu';
export const stamp=(n,zone)=>new Date(n).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short',timeZone:zone});
export const dwd='https://www.wettergefahren.de/',nws='https://www.weather.gov/hfo/';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
function fresh(value,now,limit){
 if(!finite(value)||now-value>limit||value>now+5*60000)throw Error('Stand unklar oder veraltet')
}
export function readDwd(text,now=Date.now()){
 const match=text.trim().match(/^warnWetter\.loadWarnings\(([\s\S]+)\);?$/);
 if(!match)throw Error('DWD-Format');
 const body=JSON.parse(match[1]);
 fresh(body.time,now,45*60000);
 const rows=[];
 for(const a of Object.values(body.warnings).flat()){
  if(!finite(a.end)||!finite(a.start)||a.end<=now||a.start>=a.end||!a.regionName||!a.headline)continue;
  const wind=/orkan|wind|böen|sturm/i.test(a.event+' '+a.headline);
  rows.push({source:'DWD',area:a.regionName+' · '+a.state,wind,title:a.headline,detail:a.instruction||'',url:dwd,
   severity:+a.level,from:a.start,to:a.end,zone:DE})
 }
 rows.sort((a,b)=>b.severity-a.severity||Number(b.wind)-Number(a.wind)||a.from-b.from);
 return {rows,issued:body.time}
}
export function readNws(body,now=Date.now()){
 const issued=Date.parse(body.updated);fresh(issued,now,30*60000);
 const rows=[];
 for(const f of body.features){
  const a=f.properties;
  if(!a||a.status!=='Actual'||a.messageType==='Cancel'||!a.event)continue;
  const from=Date.parse(a.onset||a.effective),until=Date.parse(a.expires),ends=Date.parse(a.ends);
  const to=finite(ends)?Math.min(ends,until):until;
  if(!finite(from)||!finite(to)||to<=now||to<=from)continue;
  rows.push({source:'NWS',area:a.areaDesc,title:a.event,detail:a.instruction||'',url:nws,
   severity:({Extreme:4,Severe:3,Moderate:2,Minor:1})[a.severity]||0,from,to,zone:HI})
 }
 return {rows:rows.sort((a,b)=>b.severity-a.severity),issued}
}
export function interval(a,now=Date.now()){
 return (a.from>now?'Ab ':'Seit ')+stamp(a.from,a.zone)+' · '+(a.source==='NWS'?'Meldung bis ':'bis ')+stamp(a.to,a.zone)+(a.zone===HI?' HST':' Berlin')
}
export async function warnings(type,point){
 const germany=type==='DWD';
 const url=germany?'https://www.dwd.de/DWD/warnungen/warnapp/json/warnings.json':
  'https://api.weather.gov/alerts/active?'+(point?'point='+point.lat.toFixed(2)+','+point.lon.toFixed(2):'area=HI');
 const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(14000)});
 if(!r.ok)throw Error();
 return germany?readDwd(await r.text()):readNws(await r.json())
}
const wildlife='https://www.fisheries.noaa.gov/pacific-islands/marine-life-viewing-guidelines/viewing-marine-wildlife-hawaii';
const park='https://www.nationalpark-wattenmeer.de/';
const noaa='https://hawaiihumpbackwhale.noaa.gov/visit/boating.html';
const dl='https://dlnr.hawaii.gov/';
export function seasonal(p,m,d){
 const tips=[];
 const add=(when,title,msg,url,active)=>tips.push({when,title,msg,url,active});
 if(!p.sea)return tips;
 if(p.zone===HI){
  add('Ganzjährig','Dämmerung und Nacht','Die hawaiische Naturschutzbehörde rät, bei Morgen- und Abenddämmerung, nachts und in trübem Wasser an Land zu bleiben. Auch tagsüber gibt es Risiken.',dl+'sharks/shark-safety/safety-tips/',true);
  add('Ganzjährig · bei Sichtung','Mönchsrobben mit Jungtier','Diesen Strandabschnitt und das angrenzende Wasser meiden. Für Mutter und Jungtier empfiehlt NOAA mindestens 150 Fuß Abstand (rund 46 m). Markierungen haben Vorrang.',wildlife,true);
  add('Tagsüber · in Ruhe­buchten','Spinnerdelfine','Delfine ruhen tagsüber in Küstennähe. Weiche aus, statt in die Gruppe zu paddeln. Halte mindestens 50 Yards (rund 46 m) Abstand.',wildlife,true);
  add('November bis Mai','Buckelwale auf Wanderung','Im Winter kommen Buckelwale nach Hawaiʻi, besonders von Januar bis März. Nicht annähern, mindestens 100 Yards (rund 92 m) Abstand halten. Das gilt bei Sichtung auch außerhalb der Saison.',noaa,m>=11||m<=5);
  add('Ab Mitte April bis November, teils Dezember','Schildkröten · Nester und Schlupf','Nachts auf weißes Licht verzichten. Nester und Laufwege zum Wasser frei halten. Wenn Jungtiere schlüpfen, einen anderen Zugang wählen.',dl+'dar/species/sea-turtles/',m>4||m===4&&d>=15);
  if(['Kahaluʻu','Hāpuna'].includes(p.name))add('Termin jährlich prüfen · morgens','Korallenlaich an der Westküste','Für Kahaluʻu und Waialea bei Hāpuna gab es zeitweise Zugangsbeschränkungen während der Korallenfortpflanzung. Die Termine wechseln. Aushänge und aktuelle Parkmeldungen vor dem Einstieg prüfen.',dl+'dsp/announcements/lunar-cycle-and-spring-tides-spawn-coral-spawning/',true);
 }
 if(['Sylt · Westerland','St. Peter-Ording','Norderney'].includes(p.name)){
  add('April bis Juli','Strandbrüter','Bleib auf ausgewiesenen Wegen und außerhalb markierter Brutflächen. Nester und Küken sind im Sand schwer zu sehen. Für den Einstieg einen freigegebenen Strandzugang nutzen.',park+'wp-content/uploads/2025/03/fb_strandbrueter_nlpv_202502_web.pdf',m>=4&&m<=7);
  add('Anfang Juni bis Mitte Juli','Seehunde · Geburt und Säugezeit','Sandbänke mit Tieren weiträumig meiden. Jungtiere in Ruhe lassen, Abstand halten und nie zwischen Mutter und Jungtier gehen.',park+'news/nachwuchs-bei-den-seehunden-2/',m===6||m===7&&d<=15)
 }
 if(p.region?.includes('Kalifornien')&&p.lat<34.5)add('Einzelne Nächte nach Hochwasser','Grunion · Laich im Strandsand','Diese Fische laichen nachts im feuchten Sand. An angekündigten Laichstränden ausweichen. Die kalifornische Fischereibehörde veröffentlicht die erwarteten Nächte. Vorhersagen für andere Strände sind nur Richtwerte.','https://wildlife.ca.gov/fishing/ocean/grunion',true);
 if(p.name==='Cocoa Beach')add('März bis Anfang Oktober','Meeresschildkröten','Nistbereiche und Wege zum Wasser meiden. Nachts keine Lampen auf den Strand richten.','https://www.cityofcocoabeach.com/CivicSend/ViewMessage/message/178068',m>=3&&m<=9||m===10&&d===1);
 if(p.region==='Neuseeland')add('Ganzjährig bei Sichtung','Robben am Strand','Mindestens 20 m Abstand halten. Tiere am Strand in Ruhe lassen und ihren Zugang zum Meer freihalten.','https://blog.doc.govt.nz/2024/11/28/summer-by-the-sea-sharks-dolphins-penguins-and-other-aquatic-celebrities/',true);
 return tips.sort((a,b)=>Number(b.active)-Number(a.active))
}
let task=0,expiry=0;
export function coastGuide(p,w){
 const el=$('#natureGuide'),box=$('#coastAlerts'),id=++task;
 clearInterval(expiry);box.replaceChildren();el.replaceChildren();el.hidden=box.hidden=!p.sea;
 if(!p.sea)return;
 const now=Date.now(),date=new Date(now).toLocaleDateString('sv-SE',{timeZone:p.zone}),[,m,d]=date.split('-').map(Number);
 const tips=seasonal(p,m,d);
 el.append(create('h3','Rücksicht am Meer'),create('p',p.name+' · '+stamp(now,p.zone)+' Ortszeit · Saisonhinweise, keine aktuelle Kartierung. Markierte Sperrungen und örtliche Anweisungen beachten.'));
 const rise=w?.daily?.sunrise?.[0],set=w?.daily?.sunset?.[0];
 if(finite(rise)&&finite(set)&&date===new Date(rise*1000).toLocaleDateString('sv-SE',{timeZone:p.zone})){
  const hh=n=>new Date(n*1000).toLocaleTimeString('de-DE',{timeZone:p.zone,hour:'2-digit',minute:'2-digit'});
  const dark=now<rise*1000||now>=set*1000;
  el.append(create('p',(dark?'Außerhalb der Tageslichtzeit. ':'')+'Sonnenaufgang '+hh(rise)+' · Untergang '+hh(set)+'. Das sind keine sicheren Surfzeiten.'))
 }
 if(!tips.length)el.append(create('p','Kein geprüfter Saisonkalender für diesen Spot. Erkundige dich vor Ort nach Brut-, Laich- und Ruhegebieten. Weiche bei Tieren oder Nestern auf einen anderen Zugang aus.'));
 const other=create('details','');other.append(create('summary','Weitere Monate im Jahr'));
 for(const t of tips){
  const item=create('div','');item.append(create('small',t.when),create('strong',t.title),create('p',t.msg),link('Quelle',t.url));
  (t.active?el:other).append(item)
 }
 if(other.childElementCount>1)el.append(other);
 if(p.zone===HI){
  el.append(link('Aktuelle Parkmeldungen',dl+'dsp/'));
  const check=create('button','Amtliche Warnungen am Spot abrufen');
  const output=create('div','');output.setAttribute('role','status');
  box.append(check,create('small','Übermittelt nur die feste Spotposition an den US-Wetterdienst.'),output);
  check.onclick=async()=>{
   clearInterval(expiry);check.disabled=true;output.textContent='NWS wird abgefragt …';
   try{
    const {rows,issued}=await warnings('NWS',p);if(id!==task)return;
    const paint=()=>{
     output.replaceChildren();
     const open=rows.filter(a=>a.to>Date.now());
     if(Date.now()-issued>1800000){output.textContent='Stand veraltet. Bitte erneut abrufen.';clearInterval(expiry);return}
     output.append(create('p','NWS · Stand '+stamp(issued,HI)+' HST'));
     if(!open.length)output.append(create('p','Kein passender Eintrag. Keine Entwarnung.'));
     for(const a of open)output.append(create('strong',a.title),create('p',a.area+' · '+interval(a)));
    };paint();expiry=setInterval(paint,15000)
   }catch{output.textContent='Warnlage unbekannt. Bitte direkt beim NWS nachsehen.'}finally{check.disabled=false}
  };
  box.append(link('NWS Honolulu',nws),link('Tsunami-Meldungen','https://www.tsunami.gov/'))
 }else if(p.region==='Deutschland')box.append(link('DWD · Wetterwarnungen',dwd));
 box.append(link('Zum Warnticker','#warnungen'));
 const a=box.lastChild;a.removeAttribute('target');a.removeAttribute('rel')
}
