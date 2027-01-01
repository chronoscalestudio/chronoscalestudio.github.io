import {coastGuide} from './schutz.js';
const $=s=>document.querySelector(s);
const fmt=(d,z,opts)=>new Date(d).toLocaleString('de-DE',{timeZone:z,...opts});
const hhmm=(n,z)=>Number.isFinite(n)?fmt(n*1000,z,{hour:'2-digit',minute:'2-digit'}):'–';
const num=(n,s,d=0)=>Number.isFinite(n)?n.toLocaleString('de-DE',{maximumFractionDigits:d})+s:'–';
const dirs='N NNO NO ONO O OSO SO SSO S SSW SW WSW W WNW NW NNW'.split(' ');
export const bearing=n=>Number.isFinite(n)?dirs[Math.round(n/22.5)%16]+' · '+num(n,'°'):'–';
const code=n=>!Number.isFinite(n)?'Keine Wetterangabe':n===0?'Klar':n===1?'Überwiegend klar':n===2?'Teils bewölkt':n===3?'Bedeckt':n<=48?'Nebel':n<=55?'Nieselregen':n<=57?'Gefrierender Nieselregen':n<=65?'Regen':n<=67?'Gefrierender Regen':n<=77?'Schnee':n<=82?'Schauer':n<=86?'Schneeschauer':n<=95?'Gewitter':'Gewitter mit Hagel';
const norm=v=>v.toLowerCase().normalize('NFD').replace(/hawaii|hawaiʻi/g,'hawai').replace(/[^a-z0-9]/g,'');
const rad=n=>n*Math.PI/180;
export function distance(a,b){
 const s=Math.sin(rad(a.lat-b.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(a.lon-b.lon)/2)**2;
 return 12742*Math.asin(Math.min(1,Math.sqrt(s)))
}
export function spots(raw){
 return raw.trim().split(/\r?\n/).filter(s=>s.trim()&&!s.startsWith('#')).flatMap(s=>{
  const [region,zone,blob]=s.split('|');
  return blob.split(';').map(text=>{
   const words=text.split(' '),lon=Number(words.pop()),lat=Number(words.pop());
   return {name:words.join(' '),lat,lon,region,zone,sea:true}
  })
 })
}
const button=(text,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b};
async function request(host,path,params,controller){
 const timeout=setTimeout(()=>controller.abort(),16000);
 try{
  const res=await fetch('https://'+host+'.open-meteo.com/v1/'+path+'?'+new URLSearchParams(params),{
   signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'
  });
  if(!res.ok)throw Error();return await res.json()
 }finally{clearTimeout(timeout)}
}
export async function surf(){
 const region=$('#region'),station=$('#station'),find=$('#spotFilter'),go=$('#forecast'),status=$('#forecastStatus'),metrics=$('#measures');
 const geo=$('#geoStatus'),town=$('#town'),matches=$('#townMatches'),forget=$('#forget');
 let places=[];
 try{const r=await fetch('./assets/spots.txt');if(!r.ok)throw Error();places=spots(await r.text())}
 catch{status.textContent='Spotliste konnte nicht geladen werden.';return}
 const regions=[...new Set(places.map(p=>p.region))];
 region.replaceChildren(...regions.map(r=>new Option(r,r)));
 let current,active=false,seq=0,search=0,pending=[],lookup,at=0;
 function clock(){
  const z=current.zone;
  $('#spotTime').textContent=z?fmt(Date.now(),z,{timeStyle:'medium'}):'–';
  $('#spotDate').textContent=z?fmt(Date.now(),z,{weekday:'short',day:'2-digit',month:'short'})+' · Ortszeit':'Ortszeit wird ermittelt';
 }
 function stop(){
  seq++;for(const ctrl of pending)ctrl.abort();pending=[];go.disabled=false;metrics.replaceChildren();status.textContent=''
 }
 function select(p,load=active){
  stop();current=p;active=load;
  $('#spotRegion').textContent=p.region;$('#spotName').textContent=p.name;clock();
  find.value='';$('#spotMatches').replaceChildren();
  if(p.sea){
   region.value=p.region;station.replaceChildren(...places.filter(x=>x.region===p.region).map(x=>new Option(x.name,places.indexOf(x))));
   station.value=String(places.indexOf(p));
  }else{
   region.selectedIndex=-1;station.replaceChildren(new Option('Region wählen',''))
  }
  go.textContent=p.sea?'Wetter & Wellen laden':'Wetter laden';
  coastGuide(p);if(active)loadData()
 }
 async function loadData(){
  stop();active=true;at=Date.now();
  const id=seq,p=current,base={latitude:p.lat.toFixed(2),longitude:p.lon.toFixed(2)},opts={timeformat:'unixtime',forecast_days:1};
  go.disabled=true;go.textContent='Lädt …';status.textContent='Modelldaten werden geladen …';
  const ask=(host,path,params)=>{
   const ctrl=new AbortController();pending.push(ctrl);
   return request(host,path,params,ctrl).catch(()=>null)
  };
  const weather=ask('api','forecast',{...base,current:'temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m',daily:'sunrise,sunset',timezone:'auto',...opts});
  const sea=p.sea?ask('marine-api','marine',{...base,current:'wave_height,wave_direction,wave_period,sea_surface_temperature',timezone:p.zone,...opts}):null;
  const [w,m]=await Promise.all([weather,sea]);if(id!==seq)return;
  go.disabled=false;go.textContent='Aktualisieren';
  if(!p.sea&&w?.timezone){p.zone=w.timezone;clock()}else if(!p.zone){$('#spotDate').textContent='Ortszeit nicht verfügbar'}
  coastGuide(p,w);const z=p.zone,a=w?.current,b=m?.current;
  const add=(name,value,note)=>{
   const div=document.createElement('div');
   for(const [tag,text] of [['span',name],['strong',value],['small',note]]){
    const t=document.createElement(tag);t.textContent=text;div.append(t)
   }
   metrics.append(div)
  };
  const messages=[];
  if(a&&Number.isFinite(a.temperature_2m)){
   add('Luft',num(a.temperature_2m,' °C',1),code(a.weather_code));
   add('Wind aus '+(Number.isFinite(a.wind_direction_10m)?bearing(a.wind_direction_10m):'–'),num(a.wind_speed_10m,' km/h',1),'Böen bis '+num(a.wind_gusts_10m,' km/h',1));
   add('Sonnenaufgang',hhmm(w.daily?.sunrise?.[0],z),'Untergang '+hhmm(w.daily?.sunset?.[0],z));
   messages.push('Wetter '+fmt(a.time*1000,z,{dateStyle:'short',timeStyle:'short'}))
  }else messages.push('Wetter nicht verfügbar');
  if(p.sea){
   if(b&&Number.isFinite(b.wave_height)){
    add('Wellen aus '+bearing(b.wave_direction),num(b.wave_height,' m',2),'Periode '+num(b.wave_period,' s',1)+' · Meer '+num(b.sea_surface_temperature,' °C',1));
    messages.push('Seegang '+fmt(b.time*1000,z,{dateStyle:'short',timeStyle:'short'}))
   }else messages.push('Keine Meeresdaten verfügbar')
  }
  status.textContent=messages.join('  /  ')+' · Open-Meteo ';
  if(!p.sea){
   const nearest=places.reduce((x,y)=>distance(p,x)<distance(p,y)?x:y);
   status.append(button('Nächster Spot der Liste · '+nearest.name+' ('+num(distance(p,nearest),' km')+') →',()=>select(nearest)))
  }
 }
 function manual(p){search++;lookup?.abort();geo.textContent='';matches.replaceChildren();select(p)}
 region.onchange=()=>manual(places.find(p=>p.region===region.value));
 station.onchange=()=>manual(places[Number(station.value)]);
 find.oninput=()=>{
  const results=$('#spotMatches'),q=norm(find.value);results.replaceChildren();if(!q)return;
  const list=places.filter(p=>norm(p.name+' '+p.region).includes(q));
  if(!list.length)results.textContent='Kein Treffer. Probiere einen Ort weiter unten.';
  for(const p of list)results.append(button(p.name+' · '+p.region,()=>manual(p)));
 };
 go.onclick=loadData;
 function local(p){
  matches.replaceChildren();geo.textContent='';select(p,true);$('#surf').scrollIntoView()
 }
 $('#townForm').onsubmit=async e=>{
  e.preventDefault();const q=town.value.trim();if(q.length<2)return;
  const id=++search;lookup?.abort();lookup=new AbortController();forget.hidden=false;matches.replaceChildren();geo.textContent='Suche läuft …';
  try{
   const r=await request('geocoding-api','search',{name:q,count:5,language:'de',format:'json'},lookup);
   if(search!==id)return;
   geo.textContent=r.results?.length?'Wähle deinen Ort.':'Kein Ort gefunden. Bitte ändere die Schreibweise.';
   for(const x of r.results||[]){
    const region=[x.admin1,x.country].filter(Boolean).join(' · ');
    matches.append(button(x.name+' · '+region,()=>local({lat:x.latitude,lon:x.longitude,name:x.name,zone:x.timezone,region})))
   }
  }catch{if(search===id)geo.textContent='Ortssuche gerade nicht erreichbar.'}
 };
 $('#here').onclick=()=>{
  const id=++search;lookup?.abort();matches.replaceChildren();forget.hidden=false;
  if(!window.isSecureContext||!navigator.geolocation){geo.textContent='Standort braucht HTTPS oder localhost. Du kannst einen Ort eingeben.';return}
  geo.textContent='Warte auf Standortfreigabe …';
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
   if(id!==search)return;
   const lat=+c.latitude.toFixed(2),lon=+c.longitude.toFixed(2);
   local({name:'Dein Standort',region:lat+'° / '+lon+'°',lat,lon})
  },err=>{if(id===search)geo.textContent=err.code===1?'Freigabe abgelehnt. Gib einfach den Ort ein.':'Standort nicht verfügbar. Bitte gib einen Ort ein.'},{enableHighAccuracy:false,timeout:12000,maximumAge:60000})
 };
 forget.onclick=()=>{
  ++search;lookup?.abort();matches.replaceChildren();town.value='';geo.textContent='Ort gelöscht.';forget.hidden=true;select(places[0],false)
 };
 select(places[0]);setInterval(clock,1000);
 setInterval(()=>{if(active&&!document.hidden&&Date.now()-at>=900000)loadData()},30000);
}
