export const project='https://github.com/annoonna/Chrono-Scale-Studio';
export const api='https://api.github.com/repos/annoonna/Chrono-Scale-Studio/releases?per_page=100';
export function githubItems(releases){
  const items=[];
  for(const r of releases){
    if(r.draft||!r.published_at)continue;
    for(const a of r.assets||[]){
      if(a.state!=='uploaded'||!/^ChronoScaleStudio_v[0-9_]+.*\.zip$/i.test(a.name)||/NICHT_ABGENOMMEN|AUDIT|WEBSITE/i.test(a.name))continue;
      if(!a.browser_download_url?.startsWith(project+'/releases/download/'))continue;
      const test=r.prerelease||/zwischenstand|beta|alpha|nightly|preview|[_-]rc\d/i.test(a.name+' '+r.tag_name);
      if(!test&&!/TEAM_READY/i.test(a.name))continue;
      items.push({channel:test?'test':'release',date:r.published_at,version:r.tag_name,title:r.name||a.name,name:a.name,notes:(r.body||'').slice(0,420),size:a.size,href:a.browser_download_url,sha:/^sha256:[a-f0-9]{64}$/.test(a.digest)?a.digest.slice(7):''});
    }
  }
  return items;
}
export const contentsApi='https://api.github.com/repos/annoonna/Chrono-Scale-Studio/contents?ref=main';
export function rootItems(files){
 const out=[];
 for(const a of files){
  if(a.type!=='file'||!a.size)continue;
  const m=/^ChronoScaleStudio_v(\d+(?:_\d+){3})_(TEAM_READY|ZWISCHENSTAND_(\d+))\.zip$/i.exec(a.name);
  if(!m)continue;
  out.push({channel:m[3]?'test':'release',name:a.name,version:m[1].replaceAll('_','.'),title:m[3]?'Zwischenstand '+m[3]:'ChronoScaleStudio',notes:'Quellpaket für Linux aus dem Projektarchiv auf GitHub.',size:a.size,href:project+'/raw/refs/heads/main/'+encodeURIComponent(a.name)})
 }
 return out.sort((a,b)=>b.name.localeCompare(a.name,'de',{numeric:true}))
}

// Nur ein gleichnamiger Text aus dem DAW-Hauptverzeichnis gehört zum Download.
// URLs aus der Dateiliste oder aus dem Notiztext werden nie als Quelle benutzt.
const noteLimit=16*1024;
const example35='ChronoScaleStudio_v0_0_23_102_ZWISCHENSTAND_35.txt';
export function noteSources(items,files){
 const entries=new Map(files.map(f=>[f.name,f]));
 return items.flatMap(item=>{
  if(!/^ChronoScaleStudio_v\d+(?:_\d+){3}_(TEAM_READY|ZWISCHENSTAND_\d+)\.zip$/.test(item.name))return [];
  const name=item.name.slice(0,-4)+'.txt', entry=entries.get(name);
  if(entry){
   if(entry.type!=='file'||!(entry.size>0&&entry.size<=noteLimit)||!/^[a-f0-9]{40,64}$/.test(entry.sha))return [];
   return [{item,url:'https://raw.githubusercontent.com/annoonna/Chrono-Scale-Studio/main/'+name+'?v='+entry.sha}];
  }
  if(name===example35&&(!item.notes?.trim()||item.href?.startsWith(project+'/raw/'))){
    return [{item,url:'./assets/'+name}];
  }
  return [];
 });
}
export async function fetchNote(url,get=fetch){
 try{
  const res=await get(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500)});
  if(!res.ok||Number(res.headers.get('content-length'))>noteLimit)return '';
  const bytes=await res.arrayBuffer();
  if(bytes.byteLength>noteLimit)return '';
  const value=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/\r\n?/g,'\n').trim();
  return /[\0-\x08\x0B-\x1F]/.test(value)?'':value;
 }catch{return ''}
}
// Erst den ganzen Text maskieren. Nur Überschrift, Aufzählung und Fettung zulassen.
export function noteHTML(value,escape,expanded=false){
 const lines=escape(value).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').split('\n');
 const date=lines.length>1&&/^\d{2}\.\d{2}\.\d{4}$/.test(lines[0])?' · '+lines.shift():'';
 const title=lines.shift();
 let list=false,body='';
 for(const line of lines.map(s=>s.trim()).filter(Boolean)){
  if(/^[-•] /.test(line)){
   if(!list)body+='<ul>';
   list=true; body+='<li>'+line.slice(2)+'</li>';
  }else{
   if(list)body+='</ul>';
   list=false;body+='<p>'+line+'</p>';
  }
 }
 if(list)body+='</ul>';
 const heading='<span><span class="meta">Entwicklungsnotiz'+date+'</span>'+title+'</span>';
 return body?'<details class="changes"'+(expanded?' open':'')+'><summary>'+heading+'</summary>'+body+'</details>':
  '<div class="changes">'+heading+'</div>';
}
