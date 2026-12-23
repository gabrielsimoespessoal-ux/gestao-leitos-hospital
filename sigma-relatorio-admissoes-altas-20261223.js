/* SIGMA — relatório nominal de admissões e altas. Somente leitura do histórico sincronizado. */
(()=>{
'use strict';
const TZ='America/Maceio';
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=v=>String(v??'').replace(/<br\s*\/?\s*>/gi,' ').replace(/<[^>]*>/g,'').trim();
const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const validDay=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s};
function dateInfo(v){
 if(v==null||v==='')return null;
 if(typeof v.toDate==='function'){try{return dateInfo(v.toDate())}catch{return null}}
 if(typeof v==='object'&&typeof v.seconds==='number')return dateInfo(new Date(v.seconds*1000+(v.nanoseconds||0)/1e6));
 const str=String(v).trim();
 // Legacy dates entered/displayed in local hospital time, not a browser's current timezone.
 const br=str.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[, ]+(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
 const local=str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/);
 if(br||local){
  const m=br||local,day=br?m[3]+'-'+m[2]+'-'+m[1]:m[1]+'-'+m[2]+'-'+m[3],time=(m[4]||'00')+':'+(m[5]||'00')+':'+(m[6]||'00');
  if(!validDay(day)||+time.slice(0,2)>23||+time.slice(3,5)>59||+time.slice(6)>59)return null;
  return {day,time:m[4]?time.slice(0,5):'',sort:day+'T'+time};
 }
 // Require ISO with explicit zone or Date; avoid browser-dependent ambiguous formats.
 if(Object.prototype.toString.call(v)!=='[object Date]'&&!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(str))return null;
 if(typeof v==='string'&&!validDay(str.slice(0,10)))return null;
 const dt=new Date(v);if(!Number.isFinite(+dt))return null;
 const p={};formatter.formatToParts(dt).forEach(x=>p[x.type]=x.value);
 const day=p.year+'-'+p.month+'-'+p.day,time=p.hour+':'+p.minute+':'+p.second;
 return {day,time:time.slice(0,5),sort:day+'T'+time};
}
const eventDate=m=>dateInfo(m.dataDesfechoObj)||dateInfo(m.dataIso)||dateInfo(m.dataDesfecho)||dateInfo(m.data);
const today=()=>dateInfo(new Date()).day;
const brDay=s=>validDay(s)?s.split('-').reverse().join('/'):s||'—';
const actText=m=>clean(String(m.acao??'').split(/<br\s*\/?\s*>/i)[0]);
function classify(m){
 const a=norm(actText(m)),i=norm(m.tipoIndicador);
 if(/^(?:solicitacao|cancelamento|reserva|reservado|remanejamento|bloqueio)/.test(a)||/previsao de alta|pre-alta|pos-alta/.test(a))return '';
 if(/^transferencia interna\b|^alta (?:da |de )?uti\b|^alta para o internamento\b/.test(a))return '';
 if(/^admissao(?:$|\s|\()/.test(a))return 'Admissão';
 if(/^transferencia externa\b|^alta por transferencia\b/.test(a))return 'Transferência externa';
 if(/^obito\b|^falecimento\b/.test(a))return 'Óbito';
 if(/^evasao\b/.test(a))return 'Evasão';
 if(/^alta(?:$| hospitalar\b| a pedido\b| para casa\b| com assistencia domiciliar\b| administrativa\b| melhorad[ao]\b)/.test(a)){
   // A classificação explícita distingue a alta para outro setor ou unidade, quando registrada.
   if(i==='alta para o internamento')return '';
   if(i==='alta por transferencia')return 'Transferência externa';
   if(i==='obito')return 'Óbito';
   if(i==='evasao')return 'Evasão';
   return 'Alta';
 }
 return '';
}
function ageAt(birth,day){
 const b=dateInfo(birth);if(!b||b.day>day)return '';
 const age=+day.slice(0,4)-+b.day.slice(0,4)-(day.slice(5)<b.day.slice(5)?1:0);
 return age>=0&&age<=130?String(age):'';
}
function sectorOf(m,kind,sectors){
 const map=new Map((sectors||[]).map(s=>[norm(s.nome),s.nome]));
 const raw=clean(m.setor),recorded=raw.replace(/\s*\(Leito\s+[^)]+\)\s*$/i,'').trim();
 const bed=raw.match(/\(Leito\s+([^)]+)\)/i)?.[1]||'';
 const directional=clean(kind==='Admissão'?m.destino:m.origem);
 const match=v=>map.get(norm(v));
 // Most historical m.setor identifies the actual bed, unlike admission origin or discharge destination.
 // Historic transfer baixa may have generic setor labels; use only known source/destination sector in this case.
 const generic=/^alta\s*\/|^hospital$|^transferencia concluida$|^saida|^extern[ao]$|^[-—]$/.test(norm(recorded));
 let name=match(recorded)||(!generic&&recorded?recorded:'')||match(directional)||'Setor não identificado';
 if(kind==='Admissão'&&match(directional)&&!match(recorded)&&!bed)name=match(directional);
 return {name,bed:bed||clean(kind==='Admissão'?m.leitoDestino||m.leito:m.leitoOrigem||m.leito)};
}
function statusOf(m){return m.contabilizarIndicadores===true?'Confirmado':m.contabilizarIndicadores===false?'Não computado':'Sem confirmação'}
function collect(moves,sectors,filters){
 const rows=[],seen=new Set();let undated=0;
 const unique=(m,when,kind)=>JSON.stringify([String(m.atendimento||m.prontuario||''),String(m.dataIso||m.data||when.sort),String(m.acao||''),String(m.setor||''),String(m.paciente||'')]);
 for(const m of moves||[]){
  if(!m||typeof m!=='object')continue;
  const kind=classify(m);if(!kind)continue;
  const type=filters.type||'both';
  if(type==='both'&&!['Admissão','Alta'].includes(kind)||type==='admission'&&kind!=='Admissão'||type==='discharge'&&kind!=='Alta'||type==='other'&&['Admissão','Alta'].includes(kind))continue;
  const sector=sectorOf(m,kind,sectors),status=statusOf(m);
  if(filters.sector&&norm(sector.name)!==norm(filters.sector))continue;
  if(filters.status&&status!==filters.status)continue;
  const when=eventDate(m);if(!when){undated++;continue}
  if(when.day<filters.from||when.day>filters.to)continue;
  const key=unique(m,when,kind);if(seen.has(key))continue;seen.add(key);
  const nascimento=m.nascimento||'';
  rows.push({kind,day:when.day,time:when.time,sort:when.sort,name:clean(m.paciente)||'—',prontuario:clean(m.atendimento||m.prontuario)||'—',age:ageAt(nascimento,when.day),sector:sector.name,bed:sector.bed,profile:clean(m.perfil),action:actText(m),indicator:clean(m.tipoIndicador),status,origin:clean(m.origem),destination:clean(m.destino)});
 }
 rows.sort((a,b)=>a.sort.localeCompare(b.sort)||a.name.localeCompare(b.name,'pt-BR'));
 return {rows,undated};
}
function grouped(rows){
 const groups=new Map();
 for(const r of rows){let v=groups.get(r.sector);if(!v)groups.set(r.sector,v={sector:r.sector,admission:0,discharge:0,other:0});v[r.kind==='Admissão'?'admission':r.kind==='Alta'?'discharge':'other']++}
 return [...groups.values()].sort((a,b)=>a.sector.localeCompare(b.sector,'pt-BR'));
}
const headers=['Nº','Data / hora','Paciente','Prontuário','Idade','Setor / leito','Perfil','Movimentação','Classificação','Indicador'];
const values=(r,i)=>[i+1,brDay(r.day)+(r.time?' '+r.time:''),r.name,r.prontuario,r.age?r.age+' a':'—',r.sector+(r.bed?' / '+r.bed:''),r.profile||'—',r.action||r.kind,r.indicator||'—',r.status];
function table(rows,offset=0){return '<table class="hsj-aa-table"><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map((r,i)=>'<tr>'+values(r,i+offset).map((v,j)=>'<td'+(j===2?' class="hsj-aa-patient"':'')+'>'+esc(v)+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'">Nenhum registro para os filtros selecionados.</td></tr>')+'</tbody></table>'}
function summary(rows){
 const admission=rows.filter(r=>r.kind==='Admissão').length,discharge=rows.filter(r=>r.kind==='Alta').length,other=rows.length-admission-discharge;
 const counts=[['Admissões',admission],['Altas',discharge],['Outras saídas',other]];
 const status=['Confirmado','Não computado','Sem confirmação'].map(k=>[k,rows.filter(r=>r.status===k).length]);
 return '<div class="hsj-aa-kpis">'+counts.map(([k,n])=>'<div><span>'+k+'</span><strong>'+n+'</strong></div>').join('')+'</div><p class="hsj-aa-meta">'+status.map(([k,n])=>esc(k)+': <b>'+n+'</b>').join(' &nbsp; · &nbsp; ')+'</p>';
}
const sectorTable=rows=>'<table class="hsj-aa-table"><thead><tr><th>Setor</th><th>Admissões</th><th>Altas</th><th>Outras saídas</th></tr></thead><tbody>'+grouped(rows).map(g=>'<tr>'+[g.sector,g.admission,g.discharge,g.other].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const csvCell=v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
const csv=rows=>'\ufeff'+[headers,...rows.map((r,i)=>values(r,i))].map(row=>row.map(csvCell).join(';')).join('\r\n');
const styleText=`
#hsj-aa-report{color:#18364f}
#hsj-aa-report .hsj-aa-panel{background:#fff;border:1px solid #d5e2ec;border-radius:10px;padding:16px;margin:0 0 14px}
#hsj-aa-report .hsj-aa-controls{display:flex;flex-wrap:wrap;align-items:end;gap:12px}
#hsj-aa-report label{font:600 12px Arial,sans-serif;color:#365368}
#hsj-aa-report input,#hsj-aa-report select{display:block;margin-top:5px;padding:9px;border:1px solid #bacddd;border-radius:6px;background:#fff;color:#19364e;font:14px Arial,sans-serif;max-width:100%}
#hsj-aa-report .hsj-aa-kpis,.hsj-aa-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin:10px 0}
.hsj-aa-kpis>div{border:1px solid #cfdfeb;background:#f0f7fa;border-radius:8px;padding:12px}
.hsj-aa-kpis span,.hsj-aa-meta{font-size:12px;color:#48647b}
.hsj-aa-kpis strong{display:block;font-size:26px;color:#0d5177}
.hsj-aa-table{width:100%;border-collapse:collapse;font-size:12px;color:#203648}
.hsj-aa-table th,.hsj-aa-table td{padding:8px;border-bottom:1px solid #dee7ee;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.hsj-aa-table th{background:#eaf2f8;color:#173e5c}
.hsj-aa-patient{font-weight:700;min-width:130px}
.hsj-aa-scroll{overflow-x:auto}.hsj-aa-scroll .hsj-aa-table{min-width:950px}
#hsj-aa-report h3{font-size:16px;color:#184464;margin:0 0 10px}
#hsj-aa-report button:disabled{opacity:.55;cursor:not-allowed}
`;
function authorized(w){return w.hsjAuthReady===true&&['Administrador','Operador'].includes(w.usuarioAtual?.perfil)}
function ready(w){return authorized(w)&&w.hsjSnapshotServidorConfirmado===true&&w.multiusuarioStatus==='sincronizado'&&w.hsjArquivoHistoricoStatus?.pronto===true&&Array.isArray(w.movimentacoesHistorico)&&w.navigator.onLine!==false}
function install(frame){
 let w,d;try{w=frame.contentWindow;d=frame.contentDocument}catch{return}
 if(!w||!d||d.getElementById('hsj-aa-report')||!d.getElementById('indicadores')||typeof w.switchTab!=='function')return;
 const nav=d.querySelector('.subnav'),host=d.querySelector('.main-container');if(!nav||!host)return;
 const style=d.createElement('style');style.textContent=styleText;d.head.appendChild(style);
 const navItem=d.createElement('div');navItem.className='nav-item';navItem.textContent='Admissões e Altas';navItem.id='hsj-aa-nav';navItem.setAttribute('role','button');navItem.tabIndex=0;navItem.hidden=true;navItem.style.display='none';
 const ref=nav.querySelector('[onclick*="indicadores"]');if(ref)ref.after(navItem);else nav.appendChild(navItem);
 const root=d.createElement('div');root.id='hsj-aa-report';root.className='tab-content';
 root.innerHTML='<div class="page-header"><div><h2>Relatório de admissões e altas</h2><p>Hospital São José · Hospitalizações e desfechos registrados no SIGMA</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="hsj-aa-print" type="button">Imprimir / PDF</button><button class="btn btn-success" id="hsj-aa-csv" type="button">Exportar CSV</button></div></div>'+
 '<section class="hsj-aa-panel"><div class="hsj-aa-controls"><label>Data inicial<input type="date" id="hsj-aa-from"></label><label>Data final<input type="date" id="hsj-aa-to"></label><label>Setor<select id="hsj-aa-sector"><option value="">Todos os setores</option></select></label><label>Movimentação<select id="hsj-aa-type"><option value="both">Admissões e altas</option><option value="admission">Somente admissões</option><option value="discharge">Somente altas</option><option value="other">Outras saídas</option><option value="all">Admissões, altas e outras saídas</option></select></label><label>Contabilização nos indicadores<select id="hsj-aa-status"><option value="">Todos os registros</option><option>Confirmado</option><option>Não computado</option><option>Sem confirmação</option></select></label><button class="btn btn-success" type="button" id="hsj-aa-search">Gerar relatório</button></div><p class="hsj-aa-meta" style="margin:12px 0 0">Admissões hospitalares e altas registradas; transferências internas e reservas não entram na contagem. Óbitos, evasões e transferências externas são outras saídas. O filtro de contabilização permite conferir os indicadores oficiais.</p></section>'+
 '<div class="hsj-aa-panel" id="hsj-aa-result" aria-live="polite"></div><div id="hsj-aa-detail"></div>';
 host.appendChild(root);
 const get=id=>root.querySelector('#hsj-aa-'+id);
 const now=today();get('from').value=now.slice(0,8)+'01';get('to').value=now;
 let page={admission:0,discharge:0,other:0},last='',current=null;
 const active=()=>root.classList.contains('active');
 const fields=()=>({from:get('from').value,to:get('to').value,sector:get('sector').value,type:get('type').value,status:get('status').value});
 function lock(message){
  current=null;last='';get('print').disabled=true;get('csv').disabled=true;
  get('result').textContent=message;get('detail').replaceChildren();
 }
 function sectorOptions(){
  const select=get('sector'),chosen=select.value,known=(w.setoresData||[]).map(s=>s.nome).filter(Boolean);
  const past=(w.movimentacoesHistorico||[]).map(m=>{const kind=classify(m);return kind?sectorOf(m,kind,w.setoresData).name:''}).filter(Boolean);
  const names=[...new Map([...known,...past].map(n=>[norm(n),n])).values()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  if(select.dataset.options!==JSON.stringify(names)){select.dataset.options=JSON.stringify(names);select.replaceChildren(new w.Option('Todos os setores',''),...names.map(n=>new w.Option(n,n)));select.value=names.includes(chosen)?chosen:''}
 }
 function renderDetail(){
  const target=get('detail');target.replaceChildren();if(!current)return;
  const sections=[['admission','Admissões',current.rows.filter(r=>r.kind==='Admissão')],['discharge','Altas',current.rows.filter(r=>r.kind==='Alta')],['other','Outras saídas',current.rows.filter(r=>!['Admissão','Alta'].includes(r.kind))]];
  for(const [key,label,list] of sections){
   const type=current.filters.type;if(type==='admission'&&key!=='admission'||type==='discharge'&&key!=='discharge'||type==='other'&&key!=='other'||type==='both'&&key==='other')continue;
   const max=Math.max(0,Math.ceil(list.length/100)-1),p=Math.min(max,page[key]||0),offset=p*100;page[key]=p;
   const box=d.createElement('section');box.className='hsj-aa-panel';box.innerHTML='<h3>'+label+' ('+list.length+')</h3><div class="hsj-aa-scroll">'+table(list.slice(offset,offset+100),offset)+'</div>';
   if(max){const controls=d.createElement('div');controls.style.cssText='display:flex;justify-content:center;align-items:center;gap:10px;margin-top:10px';const prev=d.createElement('button'),next=d.createElement('button'),label=d.createElement('span');for(const btn of [prev,next]){btn.type='button';btn.className='btn'}prev.textContent='Anterior';next.textContent='Próxima';prev.disabled=p===0;next.disabled=p===max;label.textContent='Página '+(p+1)+' de '+(max+1);prev.onclick=()=>{page[key]=p-1;renderDetail()};next.onclick=()=>{page[key]=p+1;renderDetail()};controls.append(prev,label,next);box.append(controls)}
   target.append(box);
  }
 }
 function draw(force=false){
  if(!authorized(w)){lock('Acesso restrito a operadores e administradores autenticados.');return null}
  if(!ready(w)){lock('Aguardando confirmação do servidor e do histórico arquivado. O relatório será liberado após a sincronização.');return null}
  sectorOptions();const f=fields();
  if(!validDay(f.from)||!validDay(f.to)||f.from>f.to){lock('Informe um período válido (data inicial até data final).');return null}
  const data=collect(w.movimentacoesHistorico,w.setoresData,f);
  const fingerprint=JSON.stringify([f,data]);
  if(!force&&last===fingerprint&&current)return current;
  last=fingerprint;current={...data,filters:f};
  get('print').disabled=false;get('csv').disabled=false;
  get('result').innerHTML='<h3>Resumo do período · '+esc(brDay(f.from))+' a '+esc(brDay(f.to))+'</h3>'+summary(data.rows)+(data.undated?'<p class="hsj-aa-meta">Atenção: '+data.undated+' registro(s) do tipo/setor/contabilização selecionados não têm data válida e não puderam ser associados ao período.</p>':'')+'<h3>Totais por setor</h3>'+(data.rows.length?sectorTable(data.rows):'<p class="hsj-aa-meta">Nenhuma movimentação encontrada para estes filtros.</p>');
  renderDetail();return current;
 }
 function open(){if(!authorized(w))return;w.switchTab(root.id,navItem);page={admission:0,discharge:0,other:0};draw(true)}
 navItem.onclick=open;navItem.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
 for(const id of ['from','to','sector','type','status'])get(id).onchange=()=>{page={admission:0,discharge:0,other:0};draw(true)};
 get('search').onclick=()=>{page={admission:0,discharge:0,other:0};draw(true)};
 get('csv').onclick=()=>{
  const result=draw();if(!result)return;
  const url=w.URL.createObjectURL(new w.Blob([csv(result.rows)],{type:'text/csv;charset=utf-8'}));const a=d.createElement('a');a.href=url;a.download='SIGMA_admissoes_altas_'+result.filters.from+'_'+result.filters.to+'.csv';d.body.append(a);a.click();a.remove();w.setTimeout(()=>w.URL.revokeObjectURL(url),10000);
 };
 get('print').onclick=()=>{
  const result=draw();if(!result)return;
  const f=result.filters,popup=w.open('','_blank','width=1200,height=850');if(!popup){w.alert('Permita a abertura de janelas para imprimir o relatório.');return}
  try{popup.opener=null}catch{}
  const typeLabel=get('type').selectedOptions[0]?.textContent||'';
  const blocks=[['Admissões',result.rows.filter(r=>r.kind==='Admissão')],['Altas',result.rows.filter(r=>r.kind==='Alta')],['Outras saídas',result.rows.filter(r=>!['Admissão','Alta'].includes(r.kind))]].filter(([label])=>f.type==='all'||f.type==='both'&&label!=='Outras saídas'||f.type==='admission'&&label==='Admissões'||f.type==='discharge'&&label==='Altas'||f.type==='other'&&label==='Outras saídas');
  popup.document.open();popup.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório de admissões e altas — SIGMA</title><style>@page{size:A4 landscape;margin:12mm}body{font:12px Arial,sans-serif;color:#18364f;margin:0}h1{font-size:20px;margin:8px 0}h2{font-size:16px;margin:18px 0 8px}p{margin:6px 0}.hsj-aa-table th,.hsj-aa-table td{padding:5px;border:1px solid #d6e1ea;font-size:10px}.hsj-aa-table th{background:#eaf2f8}.hsj-aa-table thead{display:table-header-group}tr{break-inside:avoid}.hsj-aa-patient{min-width:100px}.hsj-aa-kpis{grid-template-columns:repeat(3,1fr)}.hsj-aa-kpis strong{font-size:20px}'+styleText+'</style></head><body><header><b>HOSPITAL SÃO JOSÉ · NIR · SIGMA</b><h1>Relatório de admissões e altas</h1><p>Período: '+esc(brDay(f.from))+' a '+esc(brDay(f.to))+' · Setor: '+esc(f.sector||'Todos')+' · '+esc(typeLabel)+' · Indicadores: '+esc(f.status||'Todos os registros')+'</p><p>Emitido em '+esc(new Date().toLocaleString('pt-BR',{timeZone:TZ}))+'</p></header>'+summary(result.rows)+(result.undated?'<p>'+result.undated+' registro(s) sem data válida não foram associados ao período.</p>':'')+'<h2>Totais por setor</h2>'+sectorTable(result.rows)+blocks.map(([label,list])=>'<h2>'+label+' ('+list.length+')</h2>'+table(list)).join('')+'<p>Documento de uso institucional. Registros não computados ou sem confirmação não equivalem a indicadores oficiais. Transferências internas e reservas excluídas.</p></body></html>');popup.document.close();popup.focus();popup.print();
 };
 function refresh(){
  if(!root.isConnected){w.clearInterval(timer);return}
  navItem.hidden=!authorized(w);navItem.style.display=authorized(w)?'':'none';
  if(!authorized(w)){if(active())w.switchTab('painel',d.querySelector('.nav-item[onclick*="painel"]'));if(current||get('detail').children.length)lock('Acesso restrito.');return}
  if(active())draw();
 }
 const timer=w.setInterval(refresh,2500);refresh();
}
// Exposes pure functions only to Node for tests; no patient data exposed by the report.
if(typeof module!=='undefined'&&module.exports){module.exports={dateInfo,eventDate,classify,sectorOf,collect,csv,table,grouped};return}
const frame=document.getElementById('appFrame');if(!frame)return;
const retry=()=>install(frame);frame.addEventListener('load',retry);setInterval(retry,3000);retry();
})();
