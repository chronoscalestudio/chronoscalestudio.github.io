import {$,all,escape as esc,openDialog,icon,notify} from './ui.js';
import './music.js';
import {project,api,githubItems,contentsApi,rootItems} from './releases.js';
const isPages=true;
const channelNames={release:'Fertige Pakete',test:'Zwischenstände',media:'Material',tutorial:'Video-Tutorials'};
let state={items:[],legal:{},admin:false},lessons=[],channel='release',githubLoaded=false;
const meta26={version:'0.0.23.102',title:'Zwischenstand 26',notes:'Der Clip-Launcher übernimmt Ausdruckskurven und Pedal. Verbessert wurden auch die Spurfarben, der Projektwechsel und die Presets von SwarmSynth.',sha:'60de5baf0720bdd220c60f0b23ad9550de8c3a007bc12894f0610b1ef8eab3f0'};
const button=(href,label,key='download')=>'<a class="button primary small" href="'+esc(href)+'" download>'+icon(key)+esc(label)+'</a>';
const textLink=(href,label,key='download')=>'<a class="textAction" href="'+esc(href)+'" download>'+icon(key)+esc(label)+'</a>';
const apiFile=item=>'/files/'+encodeURIComponent(item.id);
const mb=n=>(n/1048576).toLocaleString('de-DE',{maximumFractionDigits:1})+' MiB';
const toDate=s=>new Date(s).toLocaleDateString('de-DE',{timeZone:'Europe/Berlin'});
const trackNames={freya:'Freyas Erwachen',glut:'Glutstrom',nacht:'Nachthimmel'};
const posters={noten:'pianoroll_ueberblick.png',tonart:'tonhoehen_ueberblick.png',schnitt:'audio_ueberblick.png'};
const topics=['Alle','Audio & MIDI','Tempo','Audio-Editor','Münder','Instrumente','Clip-Launcher','Pianoroll','Aufnahme','FLUX','Eigene'];
let topic='Alle';
const stamp=secs=>Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
const normalizeLesson=v=>v.toLowerCase().replace(/a[ -]?cap{1,2}ella/g,'acappella').replace(/seitenwerk/g,'saitenwerk').replace(/ü|ue/g,'u').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const topicsOf=l=>[l.title,l.category,l.notes,l.keywords,...(l.steps||[]).flat()].join(' ');
const chapter=(l,i)=>l.starts?.[i]??i*5;
function allLessons(){return [...lessons,...state.items.filter(x=>x.channel==='tutorial')]}
function renderLessons(){
 const query=$('#find').value.trim();
 const phrase=normalizeLesson(query);
 const q=['audiozumidi','midizuaudio','gesangalsnoten'].includes(phrase)?[phrase]:query.split(/\s+/).map(normalizeLesson);
 const filtered=allLessons().filter(l=>{
  const hay=normalizeLesson(topicsOf(l));
  return (topic==='Alle'||(l.category||'').includes(topic)||(topic==='Clip-Launcher'&&['launcher','stuecke','notenweg','acapella'].includes(l.id))||(topic==='Pianoroll'&&l.id==='tonart'))&&q.every(word=>word==='mund'?topicsOf(l).split(/[^A-Za-zÄÖÜäöü]+/).some(s=>normalizeLesson(s).includes(word)):hay.includes(word));
 });
 $('#videos').innerHTML=filtered.map((l,i)=>'<button class="lesson" data-video="'+i+'"><div class="thumb"><img loading="lazy" alt="" src="./assets/'+esc(l.poster||posters[l.id]||'klang.webp')+'"><i>'+icon('play')+'</i><small>'+(l.steps?stamp(l.duration||15):esc(l.name.split('.').pop().toUpperCase()))+'</small></div><small>'+esc(l.category||'Studio')+(l.spoken?' · Vertont':'')+'</small><strong>'+esc(l.title)+'</strong></button>').join('');
 all('[data-video]').forEach(b=>b.onclick=()=>watch(filtered[b.dataset.video]));
 $('#noVideo').hidden=!!filtered.length;
 $('#noVideo').textContent=topic==='Alle'?'Kein Treffer. Probiere „MIDI“, „Tonart“ oder „Audio“.':'Kein Treffer in dieser Auswahl. Wähle „Alle“ oder ändere die Suche.';
 $('#lessonCount').textContent=filtered.length+(filtered.length===1?' Video':' Videos');
 all('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.topic===topic)));
}
function watch(l){
 if(!l){location.hash='tutorials';return}
 $('#sound').pause();
 const path=l.steps?'./assets/'+l.id+'.mp4':l.folder?'./assets/'+l.id+'.'+l.ext:apiFile(l);
 const captions=l.steps||l.captions?'<track label="Deutsch" srclang="de" kind="captions" src="./assets/'+l.id+'.vtt">':'';
 let html='<video controls playsinline preload="metadata" src="'+path+'">'+captions+'</video>';
 const pathIds=[['audionoten','midiklang','notenweg'],['acapella','eins']].find(ids=>ids.includes(l.id));
 if(pathIds){
  const at=pathIds.indexOf(l.id);
  const series=pathIds.map(id=>lessons.find(x=>x.id===id));
  const link=(i,label)=>series[i]?'<button type="button" class="gold" data-part="'+i+'" title="'+esc(series[i].title)+'">'+label+'</button>':'<span></span>';
  html+='<div role="group" class="lessonSteps" aria-label="Filmreihe">'+link(at-1,'← Zurück')+'<span>'+esc(l.category)+' · '+(at+1)+' / '+series.length+'</span>'+link(at+1,'Weiter →')+'</div>';
 }
 if(l.id==='midiklang')html+='<p class="voiceNote">Alternativ im Arranger per Rechtsklick „In Audio umwandeln“ wählen. Dabei entsteht eine neue Spur und der MIDI-Clip wird stummgeschaltet.</p>';
 if(l.id==='eins')html+='<p class="voiceNote">„Eins?“ in Orange bedeutet, dass der erste Taktschlag unsicher ist. Unter „⋯“ stellst du die Regel fürs nächste Ablegen ein. Mit Umschalt beim Loslassen kehrst du sie für diese Datei um.</p>';
 if(l.id==='acapella')html+='<p class="voiceNote">Clip schon im Projekt? Nutze im Audio-Editor „Tempo“ und dann „Sample an DAW-Tempo anpassen“.</p>';
 if(l.id==='stuecke')html+='<p class="voiceNote">Achte auf die Auswahl. Sind in „Tonhöhen“ Noten markiert, verbindet Strg + J diese Noten. Für diese Übung wählst du Audiostücke.</p>';
 if(l.spoken)html+='<p class="voiceNote">Animierte Anleitung mit deutscher KI-Stimme. Du hörst „'+esc(trackNames[l.track])+'“ als Begleitmusik.</p>';
 if(l.steps)html+='<ol class="chapters">'+l.steps.map(([action,t,b],i)=>'<li><button class="gold" data-step="'+i+'">'+stamp(chapter(l,i))+' · '+esc(action)+'</button> · '+esc(t)+' '+esc(b)+'</li>').join('')+'</ol>';
 else html+='<p>'+esc(l.notes)+'</p>';
 html+='<div class="btnrow">'+textLink(path+(l.steps||l.folder?'':'?download=1'),'Video speichern')+(l.steps?textLink('./assets/'+l.id+'.vtt','Untertitel')+textLink('./assets/'+l.track+'.mid','MIDI zur Musik','file'):l.captions?textLink('./assets/'+l.id+'.vtt','Untertitel'):'')+'</div>';
 openDialog(l.title,html);
 const video=$('#content video'),marks=all('[data-step]');
 if(pathIds)all('[data-part]').forEach(b=>b.onclick=()=>{
  const other=lessons.find(x=>x.id===pathIds[Number(b.dataset.part)]);
  if(other){video.pause();watch(other);$('#content video').focus({preventScroll:true})}
 });
 const play=()=>video.play().catch(()=>{});
 const update=()=>marks.forEach((b,i)=>{
  if(video.currentTime>=chapter(l,i)&&(i+1===marks.length||video.currentTime<chapter(l,i+1)))b.setAttribute('aria-current','step');
  else b.removeAttribute('aria-current');
 });
 marks.forEach((b,i)=>b.onclick=()=>{video.currentTime=chapter(l,i);update();play()});
 video.ontimeupdate=update;update();play();
}
$('#videos').insertAdjacentHTML('beforebegin','<div class="topicRow" role="group" aria-label="Thema wählen">'+topics.map(t=>'<button type="button" data-topic="'+t+'" aria-pressed="false">'+t+'</button>').join('')+'<span id="lessonCount" role="status"></span></div>');
all('[data-topic]').forEach(b=>b.onclick=()=>{topic=b.dataset.topic;renderLessons()});
$('#find').oninput=renderLessons;$('#watch').onclick=()=>watch(lessons.find(l=>l.id==='noten')||lessons[0]);
function digest(sha){return sha?'<div class="digest">SHA-256 · '+esc(sha)+' <button data-copy="'+esc(sha)+'">Kopieren</button></div>':''}
function row(x){
 const cat=x.channel==='release'?'TEAM_READY':x.channel==='test'?'Testpaket':x.name.split('.').pop().toUpperCase();
 return '<article class="filebox"><div class="filehead"><div><span class="meta">'+esc(cat)+' · '+(x.date?toDate(x.date):'GitHub')+' · '+mb(x.size)+'</span><h3>'+esc(x.title)+(x.version?' · '+esc(x.version):'')+'</h3><p>'+esc(x.notes)+'</p></div>'+button(x.href||apiFile(x),x.name.split('.').pop().toUpperCase()+' laden')+'</div>'+digest(x.sha)+'</article>';
}
function renderCatalog(){
 const items=state.items.filter(x=>x.channel===channel);
 let html=items.map(row).join('');
 if(channel==='release'&&!items.some(x=>x.href)&&!state.rootSuccess){
  html+='<article class="filebox"><div class="filehead"><div><span class="meta">TEAM_READY · Linux · GitHub</span><h3>ChronoScaleStudio 0.0.23.098</h3><p>Entwicklungsfassung mit Quellcode, Startskript und Projektunterlagen. Im Projektarchiv auf GitHub verfügbar.</p></div>'+button(project+'/raw/refs/heads/main/ChronoScaleStudio_v0_0_23_098_TEAM_READY.zip','ZIP laden')+'</div><a class="textAction" href="'+project+'">'+icon('github')+'Projektarchiv ansehen</a></article>';
 }
 if(channel==='release'&&!html)html='<p>Derzeit ist kein fertiges Paket verlinkt.</p>';
 if(channel==='test'&&!items.some(x=>x.sha===meta26.sha||x.name.includes('0_0_23_102_ZWISCHENSTAND_26'))){
  html+='<article class="filebox"><span class="meta">Entwicklungsnotiz · 31.12.2026</span><h3>Zwischenstand 26 · 0.0.23.102</h3><p>'+meta26.notes+'</p><p>Das Paket ist hier noch nicht zum Download freigegeben.</p>'+(state.admin?'<button class="textAction" id="publish26">'+icon('upload')+'Zwischenstand hochladen</button>':'')+'</article>';
 }
 if(channel==='media'){
  for(const [id,title] of Object.entries(trackNames))html+='<div class="fileline"><strong>'+title+'</strong><div class="btnrow">'+textLink('./assets/'+id+'.mp3','MP3')+textLink('./assets/'+id+'.mid','MIDI')+'</div></div>';
  html+='<p>Die Musikbeispiele wurden für diese Website arrangiert und mit FluidSynth gerendert. Mit den MIDI-Dateien kannst du sie in deinem Studio neu instrumentieren.</p>';
 }
 if(isPages&&channel!=='media')html+='<a class="textAction" href="'+project+'/releases">'+icon('github')+'Alle GitHub Releases</a>';
 $('#catalog').innerHTML=html;
 all('[data-channel]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.channel===channel));
 all('[data-copy]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);notify('Prüfsumme kopiert.')}catch{openDialog('Prüfsumme','<p>'+esc(b.dataset.copy)+'</p>')}});
 
}
async function loadGithub(){
 if(!isPages||githubLoaded)return;
 githubLoaded=true;
 try{
  const get=async url=>{
   const req=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500)});
   if(!req.ok)throw Error();return req.json()
  };
  const [releases,root]=await Promise.allSettled([get(api),get(contentsApi)]);
  state.rootSuccess=root.status==='fulfilled';
  if(!state.rootSuccess&&releases.status!=='fulfilled')throw Error();
  const published=githubItems(releases.value||[]),files=rootItems(root.value||[]);
  state.items=[...published,...files.filter(f=>!published.some(p=>p.name===f.name))];
  state.items.sort((a,b)=>b.name.localeCompare(a.name,'de',{numeric:true}));
  $('#storageStatus').textContent=state.rootSuccess&&releases.status==='fulfilled'?'':'Ein Teil der GitHub-Liste ist momentan nicht verfügbar.';renderCatalog();
 }catch{githubLoaded=false;$('#storageStatus').textContent='Die GitHub-Liste konnte nicht geladen werden. Die Links zum Projektarchiv bleiben verfügbar.'}
}
all('[data-channel]').forEach(b=>b.onclick=()=>{channel=b.dataset.channel;renderCatalog();loadGithub()});
if(isPages)new IntersectionObserver(([entry])=>{if(entry.isIntersecting)loadGithub()}).observe($('#downloads'));
const defaultLegal={
 impressum:'ChronoScaleStudio\nProjektname auf GitHub: annoonna\n\nEntwurf zur internen Prüfung. Die Angaben zum Betreiber, zur Anschrift und zum elektronischen Kontakt sind noch offen.',
 datenschutz:'Entwurf zur internen Prüfung. Die Seite verwendet keine eigenen Werbe- oder Analysewerkzeuge. Bilder, Schrift, Musik und Unterrichtsvideos werden vom jeweiligen Webserver geladen. Bei einem Abruf erhält der Server technisch notwendige Informationen wie die IP-Adresse. Externe Projektlinks führen zu GitHub.\n\n'+(isPages?'Die öffentliche Fassung ist für GitHub Pages vorgesehen. Beim Aufruf des Downloadbereichs fragt der Browser die öffentlichen Releases und Paketnamen im Projektordner bei api.github.com ab.':state.local?'Die lokale Fassung speichert hochgeladene Inhalte auf dem Rechner.':'Die private Online-Fassung verwendet die Anmeldung des Hostingdienstes. Die Redaktion prüft die vom Dienst bestätigte Identität. Hochgeladene Dateien und Beschreibungen liegen bis zur Löschung im Objektspeicher.')+'\n\nVerantwortlicher, tatsächliche Anbieter, Rechtsgrundlagen, Empfänger, Speicherfristen, mögliche Drittlandtransfers und Betroffenenrechte müssen vor einer öffentlichen Freigabe geklärt werden.'
};
function legal(){
 const k=location.hash.slice(1);
 if(!['impressum','datenschutz'].includes(k))return;
 let text=state.legal[k]||defaultLegal[k];
 if(k==='datenschutz'&&state.local&&!state.legal[k])text=text.split('\n\n')[0]+'\n\nDie lokale Redaktion speichert Inhalte auf diesem Rechner. Zur Veröffentlichung sind die Angaben nach Prüfung des gewählten Hostings zu vervollständigen.';
 if(k==='datenschutz'&&!state.legal[k])text+='\n\nDer Warnticker ruft regionale Daten bei www.dwd.de und api.weather.gov ab. Bei der separaten Spotwarnung auf Hawaiʻi erhält der US-Wetterdienst ausschließlich die gewählte feste Spotposition, keine GPS-Position. Für externe Nachrichten prüft die Organisationsseite bei Themenwahl den Stand bei raw.githubusercontent.com. Die Links führen zu den jeweiligen Medien. Bei der Ortssuche erhält Open-Meteo den Suchtext. Für Wetter und Seegang werden die Koordinaten auf zwei Dezimalstellen gerundet und nach Auswahl an Open-Meteo übermittelt. Nur „Hier bin ich“ fragt den Standort beim Browser an. Die Website speichert deine Position nicht dauerhaft. Bei geöffnetem Wetterbereich werden die Werte etwa alle 15 Minuten abgefragt. Die Anbieter erhalten bei Abrufen auch die IP-Adresse.';
 openDialog(k==='impressum'?'Impressum':'Datenschutz','<p>'+esc(text)+'</p>'+(k==='impressum'?'<h4>Projekt und Lizenzen</h4><p><a href="'+project+'">annoonna auf GitHub</a> · DAW unter GPL v3 oder später. Schrift Inter unter <a href="./assets/OFL-Inter.txt">SIL OFL 1.1</a>. Die Tutorials verwenden Projektbilder, bereitgestellte Bildschirmaufnahmen und schematische Animationen. Die acht vertonten Anleitungen nutzen eine KI-Stimme. Die Webfassung der Rose beruht auf dem Rust-Modul chronoscale_rose. <a href="./rose.js" download>Quelltext der Rose</a> · <a href="./assets/GPL-3.txt">GPL v3 oder später</a>.</p>':''));
}
addEventListener('hashchange',()=>{if(!['#impressum','#datenschutz'].includes(location.hash)&&$('#modal').open)$('#modal').close();else legal()});
async function data(){
 if(isPages){
   const info=await fetch('./recht.json').then(r=>r.json()).catch(()=>({}));state.legal=info;
 }else{
   try{const r=await fetch('/api/catalog',{cache:'no-store'});if(!r.ok)throw Error();state=await r.json();$('#storageStatus').textContent=''}
   catch{$('#storageStatus').textContent='Der Dateispeicher ist gerade nicht erreichbar. Die mitgelieferten Inhalte bleiben verfügbar.'}
 }
 $('#admin').hidden=!state.admin;renderCatalog();renderLessons();
}
renderCatalog();data().then(legal);
Promise.all(['lektionen','zusatz'].map(name=>fetch('./assets/'+name+'.json').then(r=>r.json()).catch(e=>{if(name==='lektionen')throw e;return []}))).then(list=>{lessons=list.flat();renderLessons()}).catch(()=>{$('#videos').textContent='Videos konnten nicht geladen werden. Bitte lade die Seite erneut.'});
const landingHash=location.hash;
if(['#downloads','#community','#news','#surf','#festivals','#warnungen','#natur'].includes(landingHash)){
 const adjust=()=>{if(location.hash===landingHash)document.getElementById(['#festivals','#warnungen','#natur'].includes(landingHash)?'news':landingHash.slice(1)).scrollIntoView({behavior:'instant'})};
 addEventListener('load',adjust,{once:true});
 const alignment=new MutationObserver(adjust);alignment.observe($('#videos'),{childList:true});
 setTimeout(()=>alignment.disconnect(),2500);
}

import {radio} from './radio.js';
import {surf} from './surf.js';
radio(id=>watch(lessons.find(l=>l.id===id)));
surf();
