import {warnings,interval,stamp} from './schutz.js';
const $=s=>document.querySelector(s);
export function initWarnings(repaint){
 let rows=[],started=0,report='',working=false,deadline=0;
 const where=$('#warnArea'),kind=$('#warnKind'),note=$('#warnStatus');
 async function reload(){
  if(working)return;
  working=true;started=Date.now();rows=[];deadline=0;
  report='Frage DWD und NWS ab …';repaint();
  const providers=['DWD','NWS'];
  const results=await Promise.allSettled(providers.map(p=>warnings(p)));
  const reports=[];
  results.forEach((result,j)=>{
   const src=providers[j],de=src==='DWD';
   if(result.status==='rejected'){
    reports.push(src+' nicht erreichbar oder Stand veraltet');return
   }
   const {issued,rows:data}=result.value;
   reports.push(src+' · '+stamp(issued,de?'Europe/Berlin':'Pacific/Honolulu')+(de?' Berlin':' HST'));
   const limit=issued+(de?45:30)*60000;
   deadline=deadline?Math.min(limit,deadline):limit;
   for(const a of data)rows.push({...a,until:limit})
  });
  rows.sort((a,b)=>b.severity-a.severity||Number(b.wind||false)-Number(a.wind||false)||a.from-b.from);
  report=reports.join('  /  ');working=false;repaint()
 }
 function items(feed){
  const q=where.value.toLowerCase().trim(),now=Date.now(),mode=kind.value;
  const list=[];
  if(mode!=='Welt')for(const a of rows){
   if(a.to<=now||a.until<=now||mode==='Wind'&&!a.wind&&!/wind|storm|hurricane|tornado|typhoon/i.test(a.title))continue;
   if((mode==='DWD'||mode==='NWS')&&mode!==a.source)continue;
   if(q&&!(a.title+' '+a.area).toLowerCase().includes(q))continue;
   const source=a.source==='DWD'?'DWD · Stufe '+a.severity:'NWS Hawaiʻi';
   list.push({url:a.url,topic:a.source,source,date:new Date(a.from).toISOString(),title:a.title+' · '+a.area,period:interval(a),expires:Math.min(a.to,a.until)})
  }
  if(mode==='Welt'||mode==='Alle'){
   const world=feed.filter(x=>x.source==='GDACS'&&Date.parse(x.date)<=now&&Date.parse(x.date)>now-86400000&&x.title.toLowerCase().includes(q))
   .sort((a,b)=>b.priority-a.priority||b.date.localeCompare(a.date)).map(x=>({...x,expires:Date.parse(x.date)+86400000,topic:'Lagebericht',title:'Ereignis · '+x.title}));
   if(mode==='Welt')list.push(...world);
   else{
    // Keep global reports and both regional warning services within reach.
    const queues=[list.filter(x=>x.topic==='DWD'),list.filter(x=>x.topic==='NWS'),world];
    list.length=0;while(queues.some(q=>q.length))for(const queue of queues)if(queue.length)list.push(queue.shift())
   }
  }
  note.textContent=report+(deadline&&deadline<=now?' · Stand teilweise abgelaufen':'')+' · '+list.length+' Treffer';
  return list
 }
 where.oninput=repaint;kind.onchange=repaint;
 return {items,reload,due:()=>Date.now()-started>300000,expired:()=>deadline>0&&Date.now()>=deadline}
}
