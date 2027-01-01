// Fixed public endpoints. Only article links, source, headline, attribution and timestamp survive.
// No article bodies, external images, requests to sites from the reader or API tokens.
import {readFile, writeFile, rename} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export const sources=[
 ['Natur','Seenotrettung','Sea-Watch','https://sea-watch.org/news/'],
 ['Natur','Umweltschutz','Greenpeace','https://www.greenpeace.org/international/feed/'],
 ['Natur','Tierschutz','PETA Deutschland','https://www.peta.de/feed/'],
 ['Natur','Meeresschutz','Oceana','https://oceana.org/feed/'],
 ['Natur','Ozeane','Sea Shepherd','https://seashepherd.org/feed/'],
 ['Natur','Küstenschutz','Surfrider Foundation','https://www.surfrider.org/news/rss.xml'],
 ['Warnungen','Welt · Ereignisse','GDACS','https://www.gdacs.org/xml/rss_24h.xml'],
 ['Festivals','Partys','Goabase','https://www.goabase.net/api/party/json/'],
 ['Festivals','Festival-News','Festivalisten','https://festivalisten.de/feed/'],
 ['Nachrichten','Deutschland','Statistisches Bundesamt','https://www.destatis.de/SiteGlobals/Functions/RSSFeed/DE/RSSNewsfeed/Aktuell.xml'],
 ['Nachrichten','Welt','Global Voices','https://globalvoices.org/feed/'],
 ['Nachrichten','Digitales','Golem.de','https://rss.golem.de/rss.php?feed=RSS2.0'],
 ['Politik','Digitalpolitik','netzpolitik.org','https://netzpolitik.org/feed/'],
 ['Politik','Politik & Recht','Golem.de','https://rss.golem.de/rss.php?feed=RSS2.0&ms=politik-recht'],
 ['Politik','International','Global Voices','https://globalvoices.org/-/topics/politics/feed/'],
 ['IT','Programmierung','Golem.de','https://rss.golem.de/rss.php?feed=RSS2.0&ms=softwareentwicklung'],
 ['IT','Hardware & Chips','Golem.de','https://rss.golem.de/rss.php?feed=RSS2.0&ms=pc-hardware'],
 ['IT','Quantencomputer','The Quantum Insider','https://thequantuminsider.com/feed/'],
 ['IT','KI','OpenAI','https://openai.com/news/rss.xml'],
 ['IT','Linux & Software','Phoronix','https://www.phoronix.com/rss.php'],
 ['Musik','DAWs','Gearnews','https://www.gearnews.de/tag/daw/feed/'],
 ['Musik','Plug-ins','Gearnews','https://www.gearnews.de/tag/plugin/feed/'],
 ['Musik','Modular','Gearnews','https://www.gearnews.de/tag/modular/feed/'],
 ['Musik','Studio & Hardware','AMAZONA.de','https://www.amazona.de/feed/'],
 ['Musik','Synthesizer','Synth Anatomy','https://synthanatomy.com/feed'],
 ['Musik','Produktion','CDM','https://cdm.link/feed/'],
 ['Surfen','Wellenreiten','SurferToday','https://www.surfertoday.com/surfing?format=feed&type=rss'],
 ['Inline','Aggressive Inline','Be-Mag','https://be-mag.com/feed/'],
 ['Skateboard','Skateboarding','Jenkem','https://www.jenkemmag.com/home/feed/']
];
const txt=v=>v.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,'')
 .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(_,e)=>{
  if(e[0]!=='#')return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[e.toLowerCase()]||'';
  const n=e[1]==='x'?parseInt(e.slice(2),16):+e.slice(1);
  return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';
 }).replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069\s]+/g,' ').trim();
const field=(s,k)=>txt(s.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+k+'>','i'))?.[1]||'');
export function parseFeed(xml,[channel,topic,source,url]){
 const entries=[],domain=new URL(url).hostname.replace(/^(www|rss)\./,'');
 for(const match of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/ig)){
  const s=match[1],title=field(s,'title'),time=Date.parse(field(s,'pubDate'));
  if(!title||title.length>280||!Number.isFinite(time)||/^(Anzeige|Werbung|Sponsored|Advertorial)\b/i.test(title))continue;
  let u;try{u=new URL(field(s,'link'))}catch{continue}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||u.href.length>600||
   ![domain,'www.'+domain].includes(u.hostname))continue;
  u.protocol='https:';u.hash='';
  for(const key of [...u.searchParams.keys()])if(/^utm_/i.test(key))u.searchParams.delete(key);
  entries.push({channel,topic,source,title,url:u.href,date:new Date(time).toISOString(),author:field(s,'dc:creator').slice(0,90)});
 }
 return entries.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6)
}
async function load(src){
 const r=await fetch(src[3],{redirect:'error',signal:AbortSignal.timeout(14000),headers:{Accept:'*/*'}});
 if(!r.ok)throw Error('HTTP '+r.status);
 const chunks=[];let total=0;
 for await(const buf of r.body){total+=buf.length;if(total>3000000)throw Error('Feed zu groß');chunks.push(buf)}
 const data=Buffer.concat(chunks);
 const xml=new TextDecoder(/iso-8859-1/i.test(data.toString('ascii',0,100))?'windows-1252':'utf-8').decode(data);
 if(src[2]==="Goabase")return parties(JSON.parse(xml).partylist);
 if(src[2]==="Sea-Watch")return seaWatch(xml);
 if(src[2]==="GDACS")return gdacs(xml);
 const entries=parseFeed(xml,src);
 if(!entries.length)throw Error('Keine gültigen Einträge');
 return entries
}
export async function collect(out,loader=load){
 let old={};try{old=JSON.parse(await readFile(out,'utf8'))}catch{}
 const current=[];let failures=[],good=0;
 for(let k=0;k<sources.length;k+=5){
  const block=sources.slice(k,k+5);
  const responses=await Promise.allSettled(block.map(loader));
  for(const [i,res] of responses.entries()){
   const [channel,topic,source]=block[i];
   if(res.status==='fulfilled'&&res.value.length){good++;current.push(...res.value)}
   else{
    failures.push(topic);console.warn('Quelle nicht verfügbar ·',source,topic,res.reason?.message||'');
    for(const entry of old.items||[])if(entry.channel===channel&&entry.topic===topic)current.push(entry);
   }
  }
 }
 if(!good)throw Error('Alle Quellen fehlen. Die bisherige Ausgabe bleibt erhalten.');
 if(loader===load&&!failures.includes('Partys'))await enrich(current,old.items||[]);
 const payload={items:current.sort((a,b)=>b.date.localeCompare(a.date)),failures};
 // Only change the publication timestamp if news changed. Avoid empty hourly commits.
 if(JSON.stringify(payload)!==JSON.stringify({items:old.items,failures:old.failures})){
  await writeFile(out+'.tmp',JSON.stringify({...payload,updated:new Date().toISOString()})+'\n',{flag:'wx'});
  await rename(out+'.tmp',out)
 }
 console.log(good+'/'+sources.length+' Quellen · '+current.length+' Meldungen · '+failures.length+' mit Ersatzstand')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 await collect(process.argv[2]||'web/assets/nachrichten.json');
export function parties(data){
 const rows=[];
 for(const p of data.slice(0,500)){
  if(p.nameStatus!=='Scheduled'||!/^https:\/\/www\.goabase\.net\/(party|festival)\//.test(p.urlPartyHtml)||!Number.isFinite(Date.parse(p.dateEnd))||!Number.isFinite(Date.parse(p.dateStart)))continue;
  const zone=String(p.timezone);
  try{new Intl.DateTimeFormat('de',{timeZone:zone})}catch{continue}
  const clean=v=>txt(String(v||'')).slice(0,110);
  rows.push({channel:'Festivals',source:'Goabase',topic:'Partys',kind:clean(p.nameType),
    date:new Date(p.dateStart).toISOString(),end:new Date(p.dateEnd).toISOString(),zone,
    title:clean(p.nameParty),place:[clean(p.nameTown),clean(p.nameCountry)].filter(Boolean).join(', '),
    host:clean(p.nameOrganizer),url:p.urlPartyHtml,revision:clean(p.dateModified)});
 }
 if(!rows.length)throw Error('Keine Goabase-Termine');
 return rows
}
// Look up a few missing line-ups per run. Never fetch an address supplied by an event.
export function lineup(data){
 const raw=typeof data.performers==='string'?data.performers:'';
 return [...new Set(raw.split(/[\r\n]+/).map(s=>txt(s).replace(/^[►▸▶🎶\u200b\s*•·–-]+/u,'')).filter(s=>s.length>=2&&s.length<=46&&/[\p{L}]/u.test(s)&&!/dancefloor|mainfloor|wake up –|viaje musical|accommodation|glamping|book your|coming soon|line.?up|^\(.*\)$|^open decks|^\d+djs|@|https?:|www\.|[\d ()+-]{8,}|^(more|tba|live|acts?|djs?$|special guest|line.?up|tickets?|info|deko|location|tbc)\b|[:=]$/i.test(s)))].slice(0,4).join(', ')
}
async function enrich(rows,previous){
 let budget=8;
 for(const row of rows.filter(x=>x.zone&&x.source==='Goabase'&&Date.parse(x.end)>Date.now()).sort((a,b)=>Number(Date.parse(a.date)<Date.now())-Number(Date.parse(b.date)<Date.now())||a.date.localeCompare(b.date))){
  const cached=previous.find(x=>x.url===row.url);
  if(cached?.revision===row.revision&&cached?.checked){row.checked=true;if(cached.acts)row.acts=cached.acts;continue}
  const id=row.url.match(/\/(\d{3,10})\/?$/)?.[1];if(!id||budget<=0)continue;
  budget--;
  try{
   const r=await fetch('https://www.goabase.net/api/party/jsonld/'+id,{redirect:'error',signal:AbortSignal.timeout(6000)});
   if(!r.ok||Number(r.headers.get('content-length'))>900000)continue;
   const data=await r.json();
   if(data.url!==row.url||data.eventStatus!=='https://schema.org/EventScheduled')continue;
   row.checked=true;
   const acts=lineup(data);if(acts)row.acts=acts;
  }catch{/* Link and calendar entry remain available. */}
 }
}
export function seaWatch(html){
 const rows=[];
 for(const a of html.matchAll(/<a\b[^>]*href="(\/[\w-]+\/)"[^>]*data-testid="news(?:Lead|Card)"[^>]*>([\s\S]*?)<\/a>/ig)){
  const day=a[2].match(/datetime="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const title=field(a[2],'h2');
  if(day&&title&&title.length<280)rows.push({channel:'Natur',topic:'Seenotrettung',source:'Sea-Watch',date:day,title,url:'https://sea-watch.org'+a[1]});
 }
 if(!rows.length)throw Error('Sea-Watch · Liste nicht verfügbar');
 return rows.slice(0,6)
}
export function gdacs(xml){
 const rows=[],kinds={EQ:'Erdbeben',TC:'Tropischer Wirbelsturm',FL:'Überschwemmung',WF:'Vegetationsbrand',VO:'Vulkan',DR:'Dürre',TS:'Tsunami'};
 const level={Red:3,Orange:2,Green:1};
 for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/ig)){
  const get=k=>field(m[1],k);
  const event=get('gdacs:eventtype'),tag=get('gdacs:alertlevel'),area=get('gdacs:country'),url=get('link').replace(/^http:/,'https:');
  const date=get('pubDate');
  if(!Object.hasOwn(level,tag)||!Number.isFinite(Date.parse(date))||!/^https:\/\/www\.gdacs\.org\/report\.aspx\?/.test(url))continue;
  rows.push({channel:'Warnungen',topic:'Welt · Ereignisse',source:'GDACS',url,date:new Date(date).toISOString(),
   title:(kinds[event]||'Naturereignis')+' · '+(area||get('gdacs:eventname')||'siehe Lagebericht')+' · GDACS '+({Red:'Rot',Orange:'Orange',Green:'Grün'})[tag],priority:level[tag]})
 }
 if(!rows.length)throw Error('GDACS · Keine Daten');
 return rows.sort((a,b)=>b.priority-a.priority||b.date.localeCompare(a.date)).slice(0,40)
}
