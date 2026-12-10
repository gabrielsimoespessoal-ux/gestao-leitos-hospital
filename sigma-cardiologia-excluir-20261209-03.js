/* SIGMA · Cardiologia. Módulo independente, sem acesso à base de internos/leitos. */
(()=>{
'use strict';
const frame=document.getElementById('appFrame');if(!frame)return;
let ready=false;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STATUS=['Enviada','Em avaliação','Finalizada','Cancelada'];
const allowed=(from,to)=>from==='Enviada'&&['Em avaliação','Finalizada','Cancelada'].includes(to)||from==='Em avaliação'&&['Finalizada','Cancelada'].includes(to);
const fdate=x=>{if(!x)return'—';if(x.toDate)x=x.toDate();else x=new Date(x);return Number.isFinite(x.getTime())?x.toLocaleString('pt-BR'):'—'};
const short=x=>String(x||'').length>110?String(x).slice(0,107)+'…':String(x||'');
const clean=x=>String(x||'').trim().replace(/\s+/g,' ');
function setup(){
let w,d;try{w=frame.contentWindow;d=frame.contentDocument}catch{return false}
if(!d||!w||!d.querySelector('nav.subnav')||!d.querySelector('.main-container')||!w.firebaseModules?.getDocs||!w.firebaseModules?.runTransaction)return false;
if(w.__hsjCardiologia20261124)return true;
w.__hsjCardiologia20261124=true;ready=true;
const {collection,doc,query,orderBy,limit,startAfter,getDocs,addDoc,runTransaction,serverTimestamp}=w.firebaseModules;
const nav=d.querySelector('nav.subnav'),tab=d.createElement('div');
tab.id='cardiologia';tab.className='tab-content';
tab.innerHTML='<div class="page-header"><div><h2>Solicitações de Cardiologia</h2><p>Formalização e acompanhamento integrado ao painel de leitos.</p></div><button type="button" class="btn" id="hc-print">Imprimir relatório A4</button></div>'+
'<section class="hc-panel"><div class="hc-flex"><div><div class="hc-eyebrow">FORMALIZAÇÃO DE PEDIDOS</div><h3>Nova solicitação</h3><p>Selecione o setor e um paciente internado no painel de leitos.</p></div><a class="hc-public" href="https://gabrielsimoespessoal-ux.github.io/gestao-leitos-hospital/solicitar-especialidade.html" target="_blank" rel="noopener noreferrer">Formulário externo manual ↗</a></div>'+
'<form id="hc-form" autocomplete="off"><div class="hc-grid">'+
'<div style="grid-column:1/-1"><label>Setor *</label><div id="hc-quick" class="hc-buttons"></div><label>Leito e paciente internado *<select id="hc-pick" required><option value="">Selecione um setor</option></select></label></div><label>Nome do paciente *<input id="hc-paciente" minlength="3" maxlength="140" required readonly></label>'+
'<label>Leito / referência *<input id="hc-leito" maxlength="60" required readonly placeholder="Ex.: Ala A · 103" autocomplete="off"></label>'+
'<div><label>Setor *<select id="hc-setor" required><option value="">Selecione o setor</option><option>UTI</option><option>IRMÃ LIBÂNIA</option><option>ALA A</option><option>SHR</option><option>MENTAL MASCULINA</option><option>URGÊNCIA PARTICULAR</option><option>Outro</option></select></label><label id="hc-outro-wrap" hidden style="display:none">Especifique o setor *<input id="hc-outro-setor" maxlength="80" placeholder="Digite o setor" disabled></label></div>'+
'<label>Data da solicitação *<input id="hc-data" type="date" required></label>'+
'<label>Quem está solicitando *<input id="hc-solicitante" minlength="3" maxlength="120" required placeholder="Nome completo do solicitante" autocomplete="off"></label>'+
'<label>Função do solicitante <input id="hc-funcao" maxlength="80" placeholder="Opcional" autocomplete="off"></label>'+
'</div><fieldset style="border:0;padding:0;margin:12px 0"><legend style="font-size:12px;font-weight:700;color:#264b6a;margin-bottom:6px">Tipo de avaliação *</legend><div class="hc-buttons"><label style="display:inline-flex;align-items:center;gap:6px;border:1px solid #b9cede;border-radius:7px;padding:9px 12px;cursor:pointer"><input style="display:inline-block;width:auto;margin:0;accent-color:#087c9d" type="radio" name="hc-tipo" value="ECOTT" required>ECOTT</label><label style="display:inline-flex;align-items:center;gap:6px;border:1px solid #b9cede;border-radius:7px;padding:9px 12px;cursor:pointer"><input style="display:inline-block;width:auto;margin:0;accent-color:#087c9d" type="radio" name="hc-tipo" value="Avaliação da cardiologia" required>Avaliação da cardiologia</label><label style="display:inline-flex;align-items:center;gap:6px;border:1px solid #b9cede;border-radius:7px;padding:9px 12px;cursor:pointer"><input style="display:inline-block;width:auto;margin:0;accent-color:#087c9d" type="radio" name="hc-tipo" value="ECOTT + Avaliação da cardiologia" required>ECOTT + Avaliação da cardiologia</label></div></fieldset><label>Observações / motivo da solicitação *<textarea id="hc-motivo" minlength="8" maxlength="3000" rows="3" required placeholder="Descreva objetivamente o motivo da solicitação"></textarea></label>'+
'<div class="hc-toolbar"><span class="hc-note">Especialidade: <strong>Cardiologia</strong> · Campos obrigatórios (*)</span><button type="submit" class="btn btn-success" id="hc-submit">Registrar solicitação</button></div><div class="hc-feedback" id="hc-feedback" role="status"></div></form></section>'+
'<section class="hc-panel"><div class="hc-flex"><div><div class="hc-eyebrow">ACOMPANHAMENTO</div><h3>Solicitações registradas</h3><p id="hc-hint">Consulta restrita ao usuário autenticado.</p><small style="color:#7890a4;font-size:10px">Versão cardiologia · EX04</small></div><div class="hc-buttons"><button class="btn" id="hc-refresh">↻ Atualizar</button><button class="btn" id="hc-csv">Exportar CSV</button></div></div>'+
'<div id="hc-stats" class="hc-stats"></div><p class="hc-feedback" id="hc-list-feedback" role="status" aria-live="polite"></p>'+
'<div class="hc-filters"><label>Pesquisar <input id="hc-search" type="search" placeholder="Paciente, leito ou solicitante"></label><label>Status <select id="hc-filter-status"><option value="">Todos</option><option>Enviada</option><option>Em avaliação</option><option>Finalizada</option><option>Cancelada</option></select></label><label>De <input id="hc-from" type="date"></label><label>Até <input id="hc-to" type="date"></label></div>'+
'<div class="hc-scroll"><table><thead><tr><th>Solicitação</th><th>Paciente / Leito</th><th>Solicitante</th><th>Motivo</th><th>Situação</th><th>Ação</th></tr></thead><tbody id="hc-rows"><tr><td colspan="6">Carregando...</td></tr></tbody></table></div>'+
'<div class="hc-bottom"><span id="hc-count">—</span><button type="button" class="btn" id="hc-more">Carregar mais solicitações</button></div></section>'+
'<div class="hc-modal" id="hc-modal" hidden><section class="hc-dialog" role="dialog" aria-modal="true" aria-label="Detalhes da solicitação"><div class="hc-flex"><h3>Detalhes e histórico</h3><button type="button" id="hc-close" class="btn">Fechar</button></div><div id="hc-details"></div><form id="hc-change"><div class="hc-grid"><label>Novo status <select id="hc-newstatus"><option value="">Selecione o desfecho</option><option>Em avaliação</option><option>Finalizada</option><option>Cancelada</option></select></label><label>Responsável pelo registro *<input id="hc-actor" maxlength="120" placeholder="Nome completo" required></label></div><label>Observações do desfecho <textarea id="hc-note" maxlength="1000" rows="3" placeholder="Justificativa / resposta do cardiologista"></textarea></label><button type="submit" class="btn btn-success" id="hc-save">Gravar atualização</button><p class="hc-feedback" id="hc-changefeedback"></p></form><div id="hc-delete-area" style="margin-top:18px;padding-top:14px;border-top:1px solid #e3ebf1" hidden><button type="button" class="btn" id="hc-delete" style="background:#b32636;color:white;border:1px solid #a51e2d">Excluir solicitação</button><p style="margin-top:8px">Remove somente esta solicitação. O registro original permanece na auditoria restrita.</p><p id="hc-deletefeedback" class="hc-feedback" role="status"></p></div></section></div>';
d.querySelector('.main-container').appendChild(tab);
const navItem=d.createElement('div');navItem.className='nav-item';navItem.innerHTML='<span class="hsj-sigma-nav-icon" aria-hidden="true">♡</span> Cardiologia';navItem.setAttribute('role','button');navItem.tabIndex=0;navItem.setAttribute('aria-label','Solicitações de Cardiologia');
const insertBefore=[...nav.querySelectorAll('.nav-item')].find(e=>(e.getAttribute('onclick')||'').includes("'plantao'"));
if(insertBefore)nav.insertBefore(navItem,insertBefore);else nav.appendChild(navItem);
navItem.addEventListener('click',()=>{w.switchTab('cardiologia',navItem);refresh(true)});
navItem.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();navItem.click()}});
const style=d.createElement('style');style.textContent=
'#cardiologia .hc-panel{background:white;border:1px solid #d6e5ee;border-radius:13px;padding:18px;margin:14px 0;box-shadow:0 4px 18px #133d600a}#cardiologia .hc-flex{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}#cardiologia .hc-eyebrow{font-size:10px;font-weight:800;letter-spacing:.11em;color:#087f8c}#cardiologia h3{font-size:19px;margin:5px 0 3px;color:#133f68}#cardiologia .hc-panel p{font-size:12px;color:#667d91;margin:3px 0 12px}#cardiologia label{font-size:12px;font-weight:700;color:#264b6a}#cardiologia input,#cardiologia select,#cardiologia textarea{display:block;width:100%;margin:5px 0 0;padding:10px;border:1px solid #b9cede;border-radius:7px;background:#fff;color:#1a344d;box-sizing:border-box;font:13px Arial;max-width:100%}#cardiologia textarea{resize:vertical}#cardiologia .hc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}#cardiologia .hc-grid label{display:block}#cardiologia form>label{display:block}#cardiologia .hc-toolbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:9px;margin:12px 0}#cardiologia .hc-public{display:inline-block;padding:10px 13px;text-decoration:none;background:#e7f3fc;color:#075c8c;border:1px solid #bad9ec;border-radius:8px;font-weight:800;font-size:12px}#cardiologia .hc-note,#cardiologia .hc-feedback{font-size:12px;color:#527084}#cardiologia .hc-feedback{font-weight:700;margin-top:8px;white-space:pre-wrap}#cardiologia .hc-buttons{display:flex;gap:8px;flex-wrap:wrap}#cardiologia .hc-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px;margin:15px 0}#cardiologia .hc-stat{background:#edf6fc;padding:11px;border-radius:9px;border:1px solid #d5e8f5;font-size:11px;color:#547084}#cardiologia .hc-stat strong{display:block;font-size:22px;color:#115f9a}#cardiologia .hc-filters{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:8px;margin-bottom:12px}#cardiologia .hc-scroll{overflow:auto}#cardiologia table{width:100%;min-width:780px;border-collapse:collapse;font-size:12px}#cardiologia th{background:#eff5fa;text-align:left;color:#34536c;font-size:11px}#cardiologia th,#cardiologia td{padding:10px 8px;border-bottom:1px solid #e2ebf2;vertical-align:top}#cardiologia td{overflow-wrap:anywhere}#cardiologia .hc-chip{border-radius:6px;padding:5px 7px;background:#fff1d9;color:#87540a;display:inline-block;font-weight:800;white-space:nowrap}#cardiologia .hc-chip.finalizada{background:#e2f6e9;color:#166b40}#cardiologia .hc-chip.cancelada{background:#ffe6e6;color:#96363c}#cardiologia .hc-chip.avaliacao{background:#e4f0ff;color:#1e6195}#cardiologia .hc-bottom{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:13px;font-size:12px;color:#58758a}#cardiologia .hc-modal{position:fixed;inset:0;z-index:999999;display:flex;align-items:center;justify-content:center;background:#10283fac;padding:12px}#cardiologia .hc-modal[hidden]{display:none!important}#cardiologia .hc-dialog{width:min(760px,100%);max-height:92vh;overflow:auto;padding:20px;background:#fff;border-radius:13px;box-shadow:0 15px 50px #0005}#cardiologia .hc-detailgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}#cardiologia .hc-detailgrid div{border:1px solid #e3ebf1;padding:10px;border-radius:7px;font-size:12px}#cardiologia .hc-history{padding-left:18px;font-size:12px;line-height:1.6;color:#385873}#cardiologia .hc-history li{padding:5px}#cardiologia .hc-hidden{display:none}@media(max-width:780px){#cardiologia .hc-grid,#cardiologia .hc-detailgrid{grid-template-columns:1fr}#cardiologia .hc-filters{grid-template-columns:1fr 1fr}#cardiologia .hc-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}@media print{#cardiologia .hc-modal,#cardiologia form,#cardiologia .hc-filters,#cardiologia button{display:none!important}}';
d.head.appendChild(style);
const responsive=d.createElement('style');
responsive.textContent='@media screen{body:has(#cardiologia.active)>.main-container{min-width:0!important;max-width:calc(100vw - 232px)!important;width:calc(100vw - 232px)!important;padding-left:18px!important;padding-right:18px!important;box-sizing:border-box!important}#cardiologia,#cardiologia .hc-panel,#cardiologia .hc-scroll{min-width:0!important;max-width:100%!important;box-sizing:border-box!important}#cardiologia .hc-scroll{width:100%;overflow-x:auto!important}#cardiologia .hc-scroll table{width:100%!important;min-width:0!important;table-layout:fixed!important}#cardiologia .hc-scroll th,#cardiologia .hc-scroll td{padding:7px 6px!important;white-space:normal!important;overflow-wrap:anywhere!important}#cardiologia .hc-scroll th:nth-child(1){width:12%}#cardiologia .hc-scroll th:nth-child(2){width:23%}#cardiologia .hc-scroll th:nth-child(3){width:15%}#cardiologia .hc-scroll th:nth-child(4){width:26%}#cardiologia .hc-scroll th:nth-child(5){width:12%}#cardiologia .hc-scroll th:nth-child(6){width:12%}#cardiologia .hc-row-actions .btn{width:100%!important;max-width:112px!important;min-width:0!important;justify-content:center!important;display:flex!important;font-size:11px!important;padding:6px 3px!important;white-space:normal!important;text-align:center!important}#cardiologia .hc-delete-inline:disabled{opacity:.45;cursor:not-allowed}#cardiologia .hc-filters{grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr))!important}#cardiologia .hc-filters>label{min-width:0}}@media screen and (max-width:850px){body:has(#cardiologia.active)>.main-container{max-width:calc(100vw - 62px)!important;width:calc(100vw - 62px)!important;padding:12px!important}#cardiologia .hc-scroll table{min-width:650px!important}#cardiologia .hc-filters{grid-template-columns:repeat(2,minmax(0,1fr))!important}}';
d.head.appendChild(responsive);
const $=id=>d.getElementById(id);
const coll=collection(w.db,'solicitacoes_especialidades');
const dbObject=values=>w.Object.assign(new w.Object(),values);
const dbValue=value=>{
 if(Array.isArray(value))return w.Array.from(value,dbValue);
 if(value&&typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===w.Object.prototype||Object.getPrototypeOf(value)===null)){
  const out=new w.Object();for(const [k,v] of Object.entries(value))out[k]=dbValue(v);return out;
 }
 return value;
};

const PAGE=120;
let rows=[],cursor=null,more=true,loading=false,selected=null,lastUpdated=0,deleting=false;
const removedIds=new Set();
const today=()=>{const z=new Date();return new Date(z.getTime()-z.getTimezoneOffset()*60000).toISOString().slice(0,10)};
$('hc-data').value=today();
const sectorGet=$;
const sectorForm=sectorGet("hc-form");
const syncSector=()=>{const other=sectorGet("hc-setor").value==="Outro",wrap=sectorGet("hc-outro-wrap"),input=sectorGet("hc-outro-setor");wrap.hidden=!other;wrap.style.display=other?"block":"none";input.disabled=!other;input.required=other;if(!other)input.value="";};
sectorGet("hc-setor").addEventListener("change",syncSector);sectorForm.addEventListener("reset",()=>setTimeout(syncSector,0));syncSector();

const message=(t,target='hc-feedback')=>{$(target).textContent=t};
const isReadOnly=()=>!w.hsjAuthReady||!['Administrador','Operador'].includes(w.usuarioAtual?.perfil);
const canDelete=()=>!isReadOnly()&&w.usuarioAtual?.perfil==='Administrador';
let lastDeletePermission=null;
const norm=x=>clean(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const groups=['UTI','IRMÃ LIBÂNIA','ALA A','SHR','MENTAL MASCULINA','URGÊNCIA PARTICULAR','Outro'];
const groupFor=s=>{const n=norm(s.nome);return n.includes('UTI')?'UTI':n.includes('LIBANIA')?'IRMÃ LIBÂNIA':n==='ALA A'?'ALA A':n.includes('SHR')||n.includes('ALCOOL')?'SHR':n.includes('MENTAL')&&n.includes('MASCULINA')?'MENTAL MASCULINA':n.includes('URGENCIA PARTICULAR')?'URGÊNCIA PARTICULAR':'Outro'};
const eligible=(s,l)=>!s.virtual&&!l.virtual&&!/ESPERA VIRTUAL|SALAS OPERATORIAS|^SRPA$/.test(norm(s.nome))&&l.status==='ocupado'&&!!clean(l.paciente)&&!!clean(l.prontuario);
const beds=()=>isReadOnly()||!w.hsjSnapshotServidorConfirmado?[]:(w.setoresData||[]).flatMap(s=>(s.leitos||[]).filter(l=>eligible(s,l)).map(l=>({setor:s.nome,leito:String(l.n),paciente:clean(l.paciente),atendimento:clean(l.prontuario),grupo:groupFor(s)})));
const key=b=>JSON.stringify([b.setor,b.leito,b.atendimento]);
let chosenGroup='',bedList=[],bedSig='';
const quick=$('hc-quick'),pick=$('hc-pick');
$('hc-setor').closest('div').style.display='none';
$('hc-setor').required=false;
function syncBeds(force=false){
 const available=beds().filter(b=>b.grupo===chosenGroup),sig=JSON.stringify(available);
 if(!force&&sig===bedSig)return;bedSig=sig;bedList=available;
 const before=pick.value;pick.replaceChildren(new w.Option(chosenGroup?'Selecione o paciente':'Selecione um setor',''));
 available.forEach(b=>pick.add(new w.Option(b.setor+' · '+b.leito+' — '+b.paciente,key(b))));
 if(available.some(b=>key(b)===before))pick.value=before;
 syncPick();
}
function syncPick(){const b=bedList.find(x=>key(x)===pick.value);$('hc-paciente').value=b?.paciente||'';$('hc-leito').value=b?.leito||'';$('hc-setor').value=b?.grupo||'';}
groups.forEach(g=>{const btn=d.createElement('button');btn.type='button';btn.className='btn';btn.textContent=g==='Outro'?'OUTRO':g;btn.setAttribute('aria-pressed','false');btn.onclick=()=>{chosenGroup=g;[...quick.children].forEach(x=>{const active=x===btn;x.setAttribute('aria-pressed',String(active));x.style.background=active?'#087c9d':'';x.style.color=active?'white':''});pick.value='';syncBeds(true)};quick.appendChild(btn)});
pick.addEventListener('change',syncPick);
$('hc-form').addEventListener('reset',()=>w.setTimeout(()=>{chosenGroup='';[...quick.children].forEach(x=>{x.setAttribute('aria-pressed','false');x.style.background='';x.style.color=''});syncBeds(true)},0));

const hasDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v);
const tipoDe=x=>x.tipoAvaliacao||String(x.motivo||'').match(/^\[Tipo: (ECOTT|Avaliação da cardiologia|ECOTT \+ Avaliação da cardiologia)\]\s*/)?.[1]||'Não informado';
const motivoDe=x=>String(x.motivo||'').replace(/^\[Tipo: (ECOTT|Avaliação da cardiologia|ECOTT \+ Avaliação da cardiologia)\]\s*/,'');
function shown(){
const q=clean($('hc-search').value).toLowerCase(),status=$('hc-filter-status').value,from=$('hc-from').value,to=$('hc-to').value;
return rows.filter(x=>x.especialidade==='Cardiologia').filter(x=>{
 if(status&&x.status!==status)return false;
 if(from&&String(x.dataSolicitacao||'')<from)return false;
 if(to&&String(x.dataSolicitacao||'')>to)return false;
 return !q||[x.paciente,x.leito,x.setor,x.solicitante,x.motivo].some(v=>String(v||'').toLowerCase().includes(q));
});}
function render(){
lastDeletePermission=canDelete();
const visible=shown(),card=rows.filter(x=>x.especialidade==='Cardiologia');
const stats=[['Carregadas',card.length],['Enviadas',card.filter(x=>x.status==='Enviada').length],['Em avaliação',card.filter(x=>x.status==='Em avaliação').length],['Finalizadas',card.filter(x=>x.status==='Finalizada').length],['Canceladas',card.filter(x=>x.status==='Cancelada').length]];
$('hc-stats').innerHTML=stats.map(([title,num])=>'<div class="hc-stat">'+esc(title)+'<strong>'+esc(num)+'</strong></div>').join('');
$('hc-rows').innerHTML=visible.length?visible.map(x=>'<tr><td><strong>'+esc(x.dataSolicitacao||'—')+'</strong><div style="color:#688095">'+esc(fdate(x.criadoEm))+'</div></td><td><strong>'+esc(x.paciente)+'</strong><div>'+esc(x.leito)+' · '+esc(x.setor||'—')+'</div></td><td>'+esc(x.solicitante)+'<div>'+esc(x.funcao||'')+'</div></td><td><strong>'+esc(tipoDe(x))+'</strong><div>'+esc(short(motivoDe(x)))+'</div>'+'</td><td><span class="hc-chip '+(x.status==='Finalizada'?'finalizada':x.status==='Cancelada'?'cancelada':x.status==='Em avaliação'?'avaliacao':'')+'">'+esc(x.status)+'</span></td><td><div class="hc-row-actions" style="display:flex;flex-direction:column;align-items:stretch;gap:4px;width:100%;max-width:112px;min-width:0"><button type="button" class="btn hc-detail" style="white-space:nowrap;padding:7px 10px" data-id="'+esc(x.id)+'">Ver / tratar</button><button type="button" class="btn hc-delete-inline" style="background:#b32636!important;color:white!important;border:1px solid #a51e2d;white-space:nowrap;padding:6px 8px;display:inline-block" data-id="'+esc(x.id)+'" '+((deleting||!canDelete())?'disabled title="Acesso exclusivo ao administrador"':'')+'>Excluir</button></div></td></tr>').join(''):'<tr><td colspan="6">Nenhuma solicitação encontrada nos filtros atuais.</td></tr>';
$('hc-count').textContent='Exibindo '+visible.length+' de '+card.length+' solicitações carregadas'+(more?' (há páginas adicionais)':'')+'.';
$('hc-more').disabled=loading||!more;
$('hc-more').style.display=more?'':'none';
$('hc-hint').textContent='Solicitações de Cardiologia. Os pedidos integrados acompanham o atendimento no painel.';
}
async function refresh(reset=false){
 if(loading)return;
 if(isReadOnly()){message('Acesso restrito aos usuários autorizados.');return}
 if(reset){rows=[];cursor=null;more=true;render()}
 if(!more)return;
 loading=true;$('hc-refresh').disabled=true;$('hc-more').disabled=true;$('hc-hint').textContent='Consultando registros do servidor...';
 try{
  const constraints=[orderBy('criadoEm','desc'),limit(PAGE)];
  if(cursor)constraints.push(startAfter(cursor));
  const snap=await getDocs(query(coll,...constraints));
  if(snap.metadata?.fromCache)throw Error('Consulta sem confirmação do servidor. Confira a conexão.');
  const received=snap.docs.map(x=>({id:x.id,...x.data()})).filter(x=>!removedIds.has(x.id));
  const prev=new Map(rows.map(x=>[x.id,x]));received.forEach(x=>prev.set(x.id,x));
  rows=[...prev.values()].sort((a,b)=>{
    const time=x=>x.criadoEm?.toMillis?.()||new Date(x.criadoEm||0).getTime()||0;
    return time(b)-time(a);
  });
  cursor=snap.docs[snap.docs.length-1]||cursor;
  more=snap.docs.length===PAGE;
  lastUpdated=Date.now();
 }catch(err){message('Não foi possível carregar solicitações: '+String(err.message||err))}
 finally{loading=false;$('hc-refresh').disabled=false;render()}
}
$('hc-refresh').onclick=()=>refresh(true);
$('hc-more').onclick=()=>refresh(false);
['hc-search','hc-filter-status','hc-from','hc-to'].forEach(id=>$(id).addEventListener(id==='hc-search'?'input':'change',render));
$('hc-form').onsubmit=async e=>{
e.preventDefault();if(isReadOnly()){message('Não autorizado.');return}
const v=id=>clean($(id).value);
if(!$('hc-form').reportValidity())return;
const tipoAvaliacao=$('hc-form').querySelector('input[name="hc-tipo"]:checked')?.value;
if(!["ECOTT","Avaliação da cardiologia","ECOTT + Avaliação da cardiologia"].includes(tipoAvaliacao)){message('Selecione o tipo de avaliação.');return}
if(v('hc-motivo').length<8){message('Descreva o motivo com pelo menos oito caracteres.');return}
const selectedBed=beds().find(b=>key(b)===pick.value);
if(!selectedBed){message('Selecione um paciente atualmente internado.');syncBeds(true);return}
const payload={especialidade:'Cardiologia',tipoAvaliacao,dataSolicitacao:v('hc-data'),paciente:v('hc-paciente'),leito:v('hc-leito'),setor:selectedBed.setor,atendimento:selectedBed.atendimento,solicitante:v('hc-solicitante'),funcao:v('hc-funcao'),motivo:v('hc-motivo'),status:'Enviada',origem:'Formulário interno SIGMA',criadoEm:serverTimestamp()};
const btn=$('hc-submit');btn.disabled=true;message('Gravando solicitação no servidor...');
try{
 if(typeof w.hsjCardioCreate!=='function')throw Error('Versão desatualizada. Recarregue o SIGMA.');
 const {criadoEm,...fields}=payload;
 const entry={id:await w.hsjCardioCreate(JSON.stringify(fields))};
 $('hc-form').reset();$('hc-data').value=today();
 message('✓ Solicitação registrada! Protocolo: '+entry.id.slice(0,12).toUpperCase());
 await refresh(true);
}catch(err){message('Erro ao salvar: '+String(err.message||err)+'. Nenhuma confirmação de registro.')}
finally{btn.disabled=false}
};
function detail(item){
 if(deleting||removedIds.has(item.id))return;
 selected=item;
 $('hc-delete-area').hidden=!canDelete();$('hc-delete').disabled=false;message('', 'hc-deletefeedback');
 $('hc-details').innerHTML='<div class="hc-detailgrid">'+[
 ['Protocolo',item.id],['Paciente',item.paciente],['Leito / referência',item.leito],['Setor',item.setor||'—'],['Tipo de avaliação',tipoDe(item)],['Solicitante',item.solicitante],['Função',item.funcao||'—'],
 ['Solicitado em',item.dataSolicitacao],['Situação',item.status],['Criado em',fdate(item.criadoEm)],['Origem',item.origem||'—']
 ].map(([a,b])=>'<div><strong>'+esc(a)+'</strong><p style="margin:5px 0 0;white-space:pre-wrap">'+esc(b)+'</p></div>').join('')+
 '</div><h4>Motivo registrado</h4><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(motivoDe(item))+'</p><h4>Histórico auditável</h4><ol class="hc-history">'+
 (Array.isArray(item.historico)&&item.historico.length?item.historico.map(h=>'<li><strong>'+esc(h.de||'')+' → '+esc(h.para||'')+'</strong> · '+esc(fdate(h.em))+' · '+esc(h.por||'')+(h.nota?'<div>'+esc(h.nota)+'</div>':'')+'</li>').join(''):'<li>Registro original: solicitação enviada em '+esc(fdate(item.criadoEm))+'</li>')+'</ol>';
 const closed=['Finalizada','Cancelada'].includes(item.status);
 $('hc-change').classList.toggle('hc-hidden',closed||isReadOnly());
 $('hc-newstatus').value='';$('hc-actor').value='';$('hc-note').value='';message('', 'hc-changefeedback');
 [...$('hc-newstatus').options].forEach(option=>{if(option.value)option.disabled=!allowed(item.status,option.value)});
 $('hc-modal').hidden=false;
}
$('hc-rows').addEventListener('click',e=>{
 const button=e.target.closest('button[data-id]');if(!button||deleting)return;
 const item=rows.find(x=>x.id===button.dataset.id);if(!item||removedIds.has(item.id))return;
 if(button.classList.contains('hc-delete-inline')){if(canDelete())deleteRequest(item,'hc-list-feedback');return}
 if(button.classList.contains('hc-detail'))detail(item);
});
$('hc-close').onclick=()=>{if(deleting)return;$('hc-modal').hidden=true;selected=null};
$('hc-delete').onclick=()=>deleteRequest(selected,'hc-deletefeedback');
async function deleteRequest(item,feedback){
 if(!canDelete()||!item||deleting||$('hc-save').disabled||removedIds.has(item.id))return;
 const reason=w.prompt('Informe o motivo da exclusão desta solicitação (mínimo de 8 caracteres).','');
 if(reason===null)return;
 if(clean(reason).length<8||clean(reason).length>500){message('Informe um motivo de 8 a 500 caracteres.',feedback);return}
 if(!w.confirm('Excluir somente esta solicitação de cardiologia? O cadastro do paciente e o leito serão mantidos. O registro ficará arquivado na auditoria.'))return;
 deleting=true;$('hc-delete').disabled=true;$('hc-save').disabled=true;$('hc-close').disabled=true;message('Excluindo solicitação...',feedback);render();
 try{
  if(typeof w.hsjCardioDelete!=='function')throw Error('Versão desatualizada. Recarregue o SIGMA.');
  await w.hsjCardioDelete(JSON.stringify({id:item.id,expectedStatus:item.status,reason:clean(reason)}));
  removedIds.add(item.id);rows=rows.filter(x=>x.id!==item.id);
  for(const [k,items] of hearts){const remaining=items.filter(x=>x.id!==item.id);if(remaining.length)hearts.set(k,remaining);else hearts.delete(k)}
  paintHearts();render();$('hc-modal').hidden=true;selected=null;message('✓ Solicitação excluída e registrada na auditoria.','hc-list-feedback');
  await refresh(true);
 }catch(err){message('Não foi possível excluir: '+String(err.message||err),feedback)}
 finally{deleting=false;$('hc-delete').disabled=false;$('hc-save').disabled=false;$('hc-close').disabled=false;render()}
}
$('hc-modal').addEventListener('click',e=>{if(e.target===$('hc-modal'))$('hc-close').click()});
$('hc-change').onsubmit=async e=>{
e.preventDefault();if(isReadOnly()||!selected||deleting)return;
const id=selected.id,to=$('hc-newstatus').value,actor=clean($('hc-actor').value),note=clean($('hc-note').value);
if(!allowed(selected.status,to)){message('Selecione uma transição válida.','hc-changefeedback');return}
if(actor.length<3){message('Informe o nome completo do responsável.','hc-changefeedback');return}
if(['Finalizada','Cancelada'].includes(to)&&note.length<8){message('Registre uma justificativa de pelo menos 8 caracteres para o desfecho.','hc-changefeedback');return}
const button=$('hc-save');button.disabled=true;$('hc-delete').disabled=true;
try{
 const ref=doc(w.db,'solicitacoes_especialidades',id);
 if(typeof w.hsjCardioFinish!=='function')throw Error('Versão desatualizada. Recarregue o SIGMA.');
 await w.hsjCardioFinish(JSON.stringify({id,to,actor,note}));
 $('hc-modal').hidden=true;selected=null;message('✓ Atualização confirmada no servidor.');await refresh(true);
}catch(err){message('Falha no registro do desfecho: '+String(err.message||err),'hc-changefeedback')}
finally{button.disabled=false;$('hc-delete').disabled=false}
};
const csvCell=value=>{let str=String(value??'');if(/^[=+\-@\t\r]/.test(str))str="'"+str;return '"'+str.replace(/"/g,'""')+'"';};
function exportRows(){return shown().map(x=>[x.id,x.dataSolicitacao,fdate(x.criadoEm),x.paciente,x.leito,x.setor,x.solicitante,x.funcao,tipoDe(x),motivoDe(x),x.status,x.ultimoResponsavel||'',x.ultimaObservacao||'',fdate(x.atualizadoEm),JSON.stringify(x.historico||[])]);}
$('hc-csv').onclick=()=>{
 if(!rows.length)return message('Não há registros carregados para exportar.');
 const head=['Protocolo','Data','Registro','Paciente','Leito','Setor','Solicitante','Função','Tipo de avaliação','Motivo','Status','Último responsável','Última observação','Atualizado em','Histórico'];
 const csv='\uFEFF'+[head,...exportRows()].map(line=>line.map(csvCell).join(';')).join('\r\n');
 const a=d.createElement('a'),url=w.URL.createObjectURL(new w.Blob([csv],{type:'text/csv;charset=utf-8;'}));
 a.href=url;a.download='SIGMA_Cardiologia_'+today()+'.csv';d.body.appendChild(a);a.click();a.remove();w.setTimeout(()=>w.URL.revokeObjectURL(url),1000);
};
$('hc-print').onclick=()=>{
 const popup=w.open('','_blank');if(!popup){message('O navegador bloqueou a janela de impressão.');return}
 const data=shown();const tr=data.map(x=>'<tr><td>'+esc(x.dataSolicitacao||'')+'</td><td>'+esc(x.paciente)+'</td><td>'+esc(x.leito)+'</td><td>'+esc(x.setor||'—')+'</td><td>'+esc(x.solicitante)+'</td><td>'+esc(x.status)+'</td><td>'+esc(tipoDe(x))+'</td><td>'+esc(motivoDe(x))+'</td><td>'+esc(x.ultimaObservacao||'—')+'</td></tr>').join('');
 const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>SIGMA - Relatório Cardiologia</title><style>@page{size:A4 landscape;margin:9mm}body{font:10px Arial;color:#20374a}h1{color:#0b5789;font-size:20px;margin-bottom:3px}p{color:#536679;font-size:11px}table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{border:1px solid #cddce6;padding:5px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#eaf3fb}thead{display:table-header-group}tr{break-inside:avoid}.meta{border-bottom:2px solid #0c6796;margin-bottom:12px;padding-bottom:8px}</style></head><body><div class="meta"><h1>SIGMA · Hospital São José</h1><strong>NIR — Relatório de Solicitações de Cardiologia</strong><p>Emitido em '+esc(new Date().toLocaleString('pt-BR'))+' · '+data.length+' registros filtrados dentre '+rows.length+' carregados. '+(more?'Existem registros adicionais não carregados.':'')+'</p></div><table><thead><tr><th>Data</th><th>Paciente</th><th>Leito</th><th>Setor</th><th>Solicitante</th><th>Status</th><th>Tipo de avaliação</th><th>Motivo</th><th>Desfecho</th></tr></thead><tbody>'+tr+'</tbody></table><p>Documento gerado para acompanhamento de solicitações formalizadas. Não substitui registro no prontuário.</p></body></html>';
 popup.document.open();popup.document.write(html);popup.document.close();popup.focus();popup.setTimeout(()=>{if(!popup.closed)popup.print()},400);
};
render();
const hearts=new Map();let unsubscribe=null;let sigmaMonitorCardio=null;
// Expose only a boolean to the authenticated TV renderer, never the request details.
w.hsjCardioPendenteTV=atendimento=>!isReadOnly()&&!!clean(atendimento)&&hearts.has(clean(atendimento));
// Acesso local e agregado para o assistente; não altera pedidos nem amplia permissões.
w.hsjSigmaCardioMonitor=()=>!isReadOnly()&&sigmaMonitorCardio?{total:sigmaMonitorCardio.total,over24:sigmaMonitorCardio.times.filter(t=>Date.now()-t>=86400000).length,missing:sigmaMonitorCardio.missing,confirmedAt:sigmaMonitorCardio.confirmedAt}:null;
w.hsjSigmaCardioQueue=()=>!isReadOnly()&&w.hsjSnapshotServidorConfirmado===true&&w.multiusuarioStatus==='sincronizado'&&w.navigator.onLine&&sigmaMonitorCardio? sigmaMonitorCardio.pendingRows.map(x=>({...x})):null;
function paintHearts(){
 const grid=$('painel-setores-detalhado');if(!grid)return;
 for(const card of grid.querySelectorAll('.sector-box')){
  const sector=(w.setoresData||[]).find(x=>norm(x.nome)===norm(card.querySelector('.sector-title-row h3')?.textContent));if(!sector)continue;
  for(const pill of card.querySelectorAll('.leito-pill')){
   const bed=sector.leitos.find(x=>String(x.n)===String(pill.firstChild?.textContent||'').trim());
   const pending=!isReadOnly()&&bed&&eligible(sector,bed)?hearts.get(clean(bed.prontuario))||[]:[];
   let badge=pill.querySelector('.hc-heart');
   if(!pending.length){badge?.remove();continue}
   if(!badge){badge=d.createElement('button');badge.type='button';badge.className='hc-heart';badge.textContent='♥';badge.style.cssText='position:absolute;right:0;top:0;z-index:20;background:white;color:#c51d43;border:1px solid #c51d43;border-radius:50%;width:20px;height:20px;padding:0;line-height:18px;font-size:13px;cursor:pointer';pill.style.position='relative';pill.appendChild(badge)}
   badge.title=pending.length+' avaliação(ões) de Cardiologia pendente(s)';badge.setAttribute('aria-label',badge.title);
   badge.onclick=e=>{e.preventDefault();e.stopPropagation();if(isReadOnly())return;w.switchTab('cardiologia',navItem);detail(pending[0])};
  }
 }
}
function subscribe(){
 if(isReadOnly()){sigmaMonitorCardio=null;if(unsubscribe){unsubscribe();unsubscribe=null}hearts.clear();paintHearts();return}
 if(unsubscribe)return;
 unsubscribe=w.firebaseModules.onSnapshot(query(coll,w.firebaseModules.orderBy('criadoEm','desc')),snap=>{
  if(snap.metadata?.fromCache){sigmaMonitorCardio=null;return;}
  let total=0,missing=0;const times=[],pendingRows=[];const now=Date.now();for(const x of snap.docs){const v=x.data();if(v.especialidade!=='Cardiologia'||!['Enviada','Em avaliação'].includes(v.status))continue;total++;const t=typeof v.criadoEm?.toMillis==='function'?v.criadoEm.toMillis():typeof v.criadoEm==='string'?Date.parse(v.criadoEm):NaN;if(!Number.isFinite(t)||t>now)missing++;else times.push(t);pendingRows.push({sector:String(v.setor||'Não informado'),bed:String(v.leito||'—'),name:String(v.paciente||''),type:String(v.tipoAvaliacao||'Cardiologia'),time:Number.isFinite(t)&&t<=now?t:null});}sigmaMonitorCardio=snap.metadata?.hasPendingWrites?null:{total,times,missing,pendingRows,confirmedAt:now};
  const removed=snap.docChanges().filter(x=>x.type==='removed').map(x=>x.doc.id);if(removed.length){removed.forEach(id=>removedIds.add(id));rows=rows.filter(x=>!removedIds.has(x.id));render()}
  hearts.clear();snap.docs.forEach(x=>{const item={id:x.id,...x.data()};if(item.especialidade!=='Cardiologia'||!['Enviada','Em avaliação'].includes(item.status)||!item.atendimento)return;const k=clean(item.atendimento);if(!hearts.has(k))hearts.set(k,[]);hearts.get(k).push(item)});paintHearts();
 },()=>{sigmaMonitorCardio=null;unsubscribe=null;hearts.clear();paintHearts();message('Não foi possível sincronizar as pendências de Cardiologia.')});
}
let queued=false;const grid=$('painel-setores-detalhado');
if(grid)new w.MutationObserver(()=>{if(queued)return;queued=true;w.setTimeout(()=>{queued=false;paintHearts()},100)}).observe(grid,{childList:true,subtree:true});
w.setInterval(()=>{if(!d.hidden){subscribe();if(tab.classList.contains('active')){syncBeds();if(lastDeletePermission!==canDelete())render();}}},1000);
subscribe();
const previous=w.switchTab;
w.switchTab=function(tabId){const result=previous.apply(this,arguments);if(tabId==='cardiologia'){syncBeds(true);render();if(Date.now()-lastUpdated>20000)refresh(true);}return result};
return true;
}
frame.addEventListener('load',()=>{ready=false;setTimeout(setup,400)});
let attempts=0;const timer=setInterval(()=>{if(setup()||++attempts>130)clearInterval(timer)},250);
})();