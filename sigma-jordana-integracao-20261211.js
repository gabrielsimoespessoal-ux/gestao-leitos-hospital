/* SIGMA / JORDANA: consulta autenticada, sem movimentação automática. */
(()=>{
'use strict';
const frame=document.getElementById('appFrame');if(!frame)return;
const endpoint="https://uulsxmdycbihwkbftcdv.supabase.co",publicKey="sb_publishable_odmXzemIQZwx1BxrJiUYnQ_iZfPVHlV";
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
const iso=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v):'';
const displayDate=v=>iso(v)?v.split('-').reverse().join('/'):'Não informado';
const localDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Maceio',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function reservations(raw){const s=String(raw||''),m=s.match(/\[\[HSJ_EXTRA_V2:([A-Za-z0-9+/=]+)\]\]/);let early='Não informado';if(m)try{const x=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0))));if(['SIM','NAO'].includes(norm(x.pre)))early=x.pre}catch(_){}const base=norm(s.replace(/\[\[HSJ_EXTRA_V2:[A-Za-z0-9+/=]+\]\]/g,''));function get(re){const v=base.match(re)?.[1];return v==='SIM'?'SIM':v==='NAO'?'NÃO':'Não informado'}return {uti:get(/RESERVA UTI\s*:\s*(SIM|NAO)\b/),sangue:get(/RESERVA SANGUE\s*:\s*(SIM|NAO)\b/),early:early==='Não informado'?get(/INTERNACAO ANTECIPADA\s*:\s*(SIM|NAO)\b/):early}}
function install(){
 let w,d;try{w=frame.contentWindow;d=frame.contentDocument}catch(_){return false}if(!w||!d||typeof w.switchTab!=='function')return false;
 const nav=d.querySelector('nav.subnav'),main=d.querySelector('.main-container'),form=d.getElementById('box-form-mov');if(!nav||!main||!form)return false;if(d.getElementById('hsj-jordana-tab'))return true;
 const auth=()=>w.hsjAuthReady===true&&['Administrador','Operador'].includes(w.usuarioAtual?.perfil);const ready=()=>auth()&&w.hsjSnapshotServidorConfirmado===true;
 const tab=d.createElement('section');tab.id='hsj-jordana-tab';tab.className='tab-content';tab.innerHTML='<div class="page-header"><div><h2>Mapa Cirúrgico — JORDANA</h2><p>Consulta direta ao cadastro cirúrgico. A movimentação continua no fluxo oficial do SIGMA.</p></div><button type="button" class="btn" id="hsjj-disconnect">Desconectar JORDANA</button></div><div class="notes-box" id="hsjj-login"><h3 style="margin-bottom:10px">Conectar ao JORDANA</h3><p style="margin-bottom:12px">Use sua conta aprovada do JORDANA. A senha não é armazenada neste sistema. Se necessário, <a href="https://centro-cirurgico-hospital.vercel.app/app" target="_blank" rel="noopener noreferrer">teste seu acesso diretamente no JORDANA</a>.</p><form id="hsjj-auth"><div class="form-grid"><div class="form-group"><label for="hsjj-email">E-mail do JORDANA</label><input id="hsjj-email" type="email" autocomplete="username" required></div><div class="form-group"><label for="hsjj-pass">Senha do JORDANA</label><input id="hsjj-pass" type="password" autocomplete="current-password" required></div></div><button class="btn" type="submit">Conectar</button></form></div><div class="notes-box" id="hsjj-query" hidden><h3 style="margin-bottom:12px">Buscar pacientes</h3><form id="hsjj-search"><div class="form-grid"><div class="form-group"><label for="hsjj-mode">Pesquisar por</label><select id="hsjj-mode"><option value="nome">Nome</option><option value="cpf">CPF</option><option value="ids">IDS</option></select></div><div class="form-group"><label for="hsjj-term">Busca</label><input id="hsjj-term" maxlength="120" autocomplete="off" placeholder="Digite o nome, CPF ou IDS"></div></div><button class="btn" type="submit">Pesquisar cadastro</button></form><hr style="margin:16px 0;border:0;border-top:1px solid #ddd"><form id="hsjj-map"><h3 style="margin-bottom:10px">Mapa por período</h3><div class="form-grid"><div class="form-group"><label for="hsjj-from">De</label><input id="hsjj-from" type="date" required></div><div class="form-group"><label for="hsjj-to">Até</label><input id="hsjj-to" type="date" required></div></div><button class="btn" type="submit">Consultar Mapa Cirúrgico</button></form></div><p id="hsjj-status" role="status" style="margin:12px 0;color:#334155"></p><div id="hsjj-results"></div><div id="hsjj-detail"></div><button type="button" class="btn" id="hsjj-next" hidden>Próxima página</button>';
 main.append(tab);const style=d.createElement('style');style.textContent='#hsj-jordana-tab [hidden]{display:none!important}html:has(#hsj-jordana-tab.active) #hsj-drawer-wrap{display:none!important;pointer-events:none!important}';tab.prepend(style);const $=id=>d.getElementById(id);const item=d.createElement('div');item.className='nav-item';item.textContent='Mapa Cirúrgico — JORDANA';item.setAttribute('onclick',"switchTab('hsj-jordana-tab', this)");item.style.order='7';nav.append(item);
 const shortcut=d.createElement('button');shortcut.type='button';shortcut.className='btn';shortcut.id='hsjj-import';shortcut.textContent='Importar paciente do JORDANA';shortcut.style.cssText='margin:0 0 12px;background:#07598c';shortcut.onclick=()=>{if(!ready())return w.alert('Aguarde a sincronização do painel.');const sector=d.getElementById('mov-setor')?.value,bed=d.getElementById('mov-leito')?.value;if(available(sector,bed))target={sector,bed};else target=null;const wrap=d.getElementById('hsj-drawer-wrap');if(wrap)wrap.style.display='none';w.switchTab(tab.id,item)};form.insertBefore(shortcut,form.querySelector('.form-grid')||null);
 const summary=d.createElement('div');summary.id='hsjj-form-summary';summary.style.cssText='display:none;padding:12px;margin:0 0 12px;border:1px solid #cbd5e1;background:#f8fafc;border-radius:7px';shortcut.insertAdjacentElement('afterend',summary);
 let token='',expires=0,epoch=0,query=null,offset=0,abort=null,imported=null,target=null;
 const msg=t=>{$('hsjj-status').textContent=t};
 // A consulta JORDANA nunca deve ficar atrás do gerenciador. Fecha a
 // janela antiga somente enquanto esta aba está ativa, sem mexer no leito.
 function closeDrawerOnJordana(){
  if(!tab.classList.contains('active'))return;
  const drawer=$('hsj-drawer-wrap');
  if(drawer&&drawer.style.display!=='none')drawer.style.display='none';
 }
 const tabWatch=new w.MutationObserver(closeDrawerOnJordana);
 tabWatch.observe(tab,{attributes:true,attributeFilter:['class']});

 const connected=()=>!!token&&Date.now()<expires&&auth();
 function clearResults(){epoch++;abort?.abort();abort=null;query=null;offset=0;$('hsjj-results').replaceChildren();$('hsjj-detail').replaceChildren();$('hsjj-next').hidden=true;$('hsjj-term').value=''}
 function reset(){if(imported)clearImport();clearResults();token='';expires=0;$('hsjj-pass').value='';$('hsjj-email').value='';$('hsjj-login').hidden=false;$('hsjj-query').hidden=true;$('hsjj-disconnect').hidden=true}
 function sync(){closeDrawerOnJordana();const ok=auth();item.hidden=!ok;item.style.display=ok?'':'none';if(shortcut.hidden===ok)shortcut.hidden=!ok;const display=ok?'inline-flex':'none';if(shortcut.style.display!==display)shortcut.style.display=display;if(!ok){if(token||query)reset();summary.replaceChildren();summary.style.display='none';imported=null;if(tab.classList.contains('active'))w.switchTab('painel',nav.querySelector('[onclick*="painel"]'));return}if(token&&!connected()){reset();msg('Sessão do JORDANA encerrada. Conecte novamente.')} }
 async function api(path,body,access,signal){const res=await w.fetch(endpoint+path,{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal});if(!res.ok){const e=Error(res.status===401||res.status===403?'Acesso ao JORDANA negado ou sessão expirada.':'Não foi possível consultar o JORDANA.');e.status=res.status;try{const detail=await res.json();e.code=typeof detail.error_code==='string'?detail.error_code:typeof detail.code==='string'?detail.code:''}catch(_){}throw e}return res.json()}
 $('hsjj-auth').onsubmit=async e=>{e.preventDefault();closeDrawerOnJordana();if(!auth())return;const email=$('hsjj-email').value.trim(),password=$('hsjj-pass').value;const btn=e.currentTarget.querySelector('button');if(!email||!password)return;reset();$('hsjj-email').value=email;const current=epoch;abort=new AbortController();const controller=abort,signal=controller.signal;let timedOut=false;const deadline=w.setTimeout(()=>{timedOut=true;controller.abort()},20000);btn.disabled=true;let phase='auth';msg('Autenticando no JORDANA...');try{const data=await api('/auth/v1/token?grant_type=password',{email,password},'',signal);if(current!==epoch||!auth())return;if(!data.access_token)throw Error('Não foi possível conectar.');token=data.access_token;expires=Date.now()+Math.min(15*60,Math.max(1,Number(data.expires_in)||3600))*1000;phase='consulta';msg('Login confirmado. Verificando a autorização de consulta...');await api('/rest/v1/rpc/hsj_sigma_buscar_jordana',{p_mode:'nome',p_query:'HSJ-SIGMA-VERIFICACAO-SEM-RESULTADOS-20261211',p_offset:0},token,signal);if(current!==epoch||!connected())return;$('hsjj-login').hidden=true;$('hsjj-query').hidden=false;$('hsjj-disconnect').hidden=false;msg('Conectado. Selecione a busca desejada.')}catch(err){if(current===epoch){reset();$('hsjj-email').value=email;let reason;if(timedOut){reason='O JORDANA demorou para responder. Tente conectar novamente.'}else if(!err.status){reason=err.name==='TypeError'?'Falha de comunicação com o JORDANA. Confira a conexão e tente novamente.':'Não foi possível validar a resposta do JORDANA. Tente novamente.'}else if(phase==='auth'){if(err.code==='invalid_credentials')reason='E-mail ou senha do JORDANA não reconhecidos. Teste sua conta diretamente no JORDANA.';else if(err.code==='email_not_confirmed')reason='O e-mail da conta do JORDANA ainda não foi confirmado.';else if(err.status===429)reason='Muitas tentativas de login. Aguarde e tente novamente.';else if(err.status>=500)reason='O serviço de login do JORDANA está indisponível no momento.';else reason='O login do JORDANA foi recusado (HTTP '+err.status+'). Teste sua conta diretamente no JORDANA.'}else{if(err.status===401||err.status===403||err.code==='42501')reason='Login confirmado, mas a autorização de consulta foi negada. Confirme se seu acesso ao JORDANA está aprovado.';else reason='Login confirmado, mas a consulta de integração falhou (HTTP '+err.status+'). Informe esta mensagem ao suporte.'}msg(reason)}}finally{w.clearTimeout(deadline);btn.disabled=false;$('hsjj-pass').value=''}};
 $('hsjj-disconnect').onclick=()=>{reset();msg('Sessão encerrada.')};
 $('hsjj-from').value=$('hsjj-to').value=localDate();
 function textNode(tag,value,parent){const el=d.createElement(tag);el.textContent=value;parent?.append(el);return el}
 function fieldText(container,label,value){const line=d.createElement('p');line.style.cssText='margin:5px 0;font-size:.9rem';textNode('strong',label+': ',line);line.append(d.createTextNode(String(value||'Não informado')));container.append(line)}
 function activeMatches(p){return (w.setoresData||[]).flatMap(s=>(s.leitos||[]).filter(l=>['ocupado','reservado'].includes(l.status)).filter(l=>{const b=w.basePacientesCadastrados?.[l.prontuario]||{};return norm(l.paciente||b.nome)===norm(p.patient_name)&&(!b.nascimento||!p.birth_date||b.nascimento===p.birth_date)}).map(l=>({setor:s.nome,leito:l.n,status:l.status})))}
 function available(sector,bed){return (w.setoresData||[]).find(s=>s.nome===sector&&!s.virtual)?.leitos?.some(l=>String(l.n)===String(bed)&&l.status==='disponivel'&&!l.virtual)}
 function localCandidates(p){if(!p.birth_date)return [];return Object.entries(w.basePacientesCadastrados||{}).filter(([pr,b])=>!/^RESERVA-SEM-PR-/i.test(pr)&&norm(b.nome)===norm(p.patient_name)&&b.nascimento===p.birth_date)}
 function showDetail(p){if(!connected())return;const div=$('hsjj-detail');div.replaceChildren();div.className='notes-box';textNode('h3','Conferir paciente — '+p.patient_name,div);for(const [k,v] of [['CPF',p.cpf],['IDS',p.ids],['Nascimento',displayDate(p.birth_date)],['Sexo',p.sex],['Telefone',p.phone],['Especialidade',p.specialty],['Médico',p.surgeon],['Procedimento',p.procedure_name],['Data da cirurgia',displayDate(p.surgery_date)],['Horário',p.scheduled_time],['Situação',p.patient_status]])fieldText(div,k,v);const r=reservations(p.map_reservations);fieldText(div,'Reserva UTI',r.uti);fieldText(div,'Reserva de sangue',r.sangue);fieldText(div,'Internação antecipada',r.early);
 const active=activeMatches(p);if(active.length){textNode('p','Possível paciente já interno/reservado: '+active.map(x=>x.setor+' / '+x.leito+' ('+x.status+')').join('; ')+'. Confira o cadastro existente no painel antes de movimentar.',div);return}
 const candidates=localCandidates(p);if(candidates.length)textNode('p','Há cadastro(s) SIGMA com mesmo nome e nascimento. Confirme o prontuário no sistema de origem antes de usar: '+candidates.map(x=>x[0]).join(', '),div);
 textNode('p','O IDS não é o prontuário do SIGMA. Confira a identidade, o atendimento e o leito antes de salvar.',div);
 const dest=d.createElement('div');dest.className='form-grid';const sec=d.createElement('select'),bed=d.createElement('select');
 const add=(select,label,value)=>{const o=d.createElement('option');o.value=value;o.textContent=label;select.append(o)};
 const field=(label,select)=>{const box=d.createElement('div');box.className='form-group';textNode('label',label,box);box.append(select);dest.append(box)};
 add(sec,'Selecione o setor','');for(const s of w.setoresData||[])if(!s.virtual&&(s.leitos||[]).some(l=>l.status==='disponivel'&&!l.virtual))add(sec,s.nome,s.nome);
 function populate(){bed.replaceChildren();add(bed,'Selecione o leito','');const s=(w.setoresData||[]).find(x=>x.nome===sec.value);for(const l of s?.leitos||[])if(l.status==='disponivel'&&!l.virtual)add(bed,'Leito '+l.n,String(l.n))}
 sec.onchange=populate;if(target&&available(target.sector,target.bed)){sec.value=target.sector;populate();bed.value=String(target.bed)}else populate();
 field('Setor de destino',sec);field('Leito disponível',bed);div.append(dest);
 const btn=(label,action)=>{const b=textNode('button',label,div);b.type='button';b.className='btn';b.style.margin='8px 8px 0 0';b.onclick=()=>fill(p,action,sec.value,bed.value)};
 btn('Preparar admissão','Admissão');btn('Preparar reserva de leito','Reservado');if(p.stage==='mapa_cirurgico'&&!['SUSPENSA','SUSPENSO','REALIZADA','CANCELADA','CANCELADO'].includes(norm(p.patient_status)))btn('Preparar reserva cirúrgica','Reserva Cirúrgica Eletiva');
 }
 function clearImport(){imported=null;summary.replaceChildren();summary.style.display='none'}
 function sameImportContext(draft){return imported===draft&&ready()&&connected()&&d.getElementById('hsj-drawer-wrap')?.style.display==='flex'&&$('mov-setor')?.value===draft.sector&&String($('mov-leito')?.value)===draft.bed&&available(draft.sector,draft.bed)}
 function sexValue(value){const key=norm(value);return ['F','FEMININO','FEMALE'].includes(key)?'Feminino':['M','MASCULINO','MALE'].includes(key)?'Masculino':''}
 function applyImport(draft){
  if(!sameImportContext(draft))return false;
  const p=draft.patient,action=draft.action;
  const set=(id,value)=>{const el=$(id);if(el)el.value=value??''};
  const actionEl=$('mov-acao');if(![...actionEl.options].some(o=>o.value===action))return false;
  // Rotinas do painel podem reconstruir os seletores ao alterar a ação.
  // Conclua essas rotinas antes de escrever os dados de identidade.
  set('mov-acao',action);actionEl.dispatchEvent(new w.Event('change',{bubbles:true}));
  if(typeof w.atualizarSelectLeitosMov==='function')w.atualizarSelectLeitosMov();
  set('mov-leito',draft.bed);
  if(!sameImportContext(draft))return false;
  if(action==='Reserva Cirúrgica Eletiva'){
   const medico=$('mov-medico'),match=[...(medico?.options||[])].find(o=>norm(o.value)===norm(p.surgeon)||norm(o.textContent)===norm(p.surgeon));
   set('mov-medico',match?.value||'');
   const hora=String(p.scheduled_time||'').slice(0,5);
   set('mov-data-cirurgia',iso(p.surgery_date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)?p.surgery_date+'T'+hora:'');
   set('mov-procedimento',p.procedure_name||'');
  }
  set('mov-paciente',String(p.patient_name||'').trim());
  set('mov-nascimento',iso(p.birth_date));
  set('mov-sexo',sexValue(p.sex));
  return importFieldsMatch(draft);
 }
 function importFieldsMatch(draft){const p=draft.patient;return $('mov-acao')?.value===draft.action&&norm($('mov-paciente')?.value)===norm(p.patient_name)&&$('mov-nascimento')?.value===iso(p.birth_date)&&$('mov-sexo')?.value===sexValue(p.sex)}
 function showImportState(draft){if(imported!==draft)return;const correct=sameImportContext(draft)&&importFieldsMatch(draft);const message=correct?'Dados disponíveis preenchidos. Confira nome, nascimento, sexo e ação antes de salvar.':'Atenção: confira os campos. Se algum dado importado estiver em branco, use Preencher dados novamente.';if(draft.notice.textContent!==message)draft.notice.textContent=message;const color=correct?'rgb(22, 101, 52)':'rgb(154, 52, 18)';if(draft.notice.style.color!==color)draft.notice.style.color=color}
 function retryImport(draft){if(!sameImportContext(draft)||draft.touched)return;if(!importFieldsMatch(draft))applyImport(draft);showImportState(draft)}
 function fill(p,action,sector,bed){
  if(!connected()||!ready())return msg('Aguarde a sincronização do painel e confirme a sessão.');
  if(!available(sector,bed))return msg('Selecione um leito disponível ou atualize a consulta.');
  if(activeMatches(p).length){msg('Possível duplicidade. Consulte o painel existente.');return}
  if(!String(p.patient_name||'').trim()){msg('Cadastro sem nome. Confira o paciente no JORDANA.');return}
  if(!w.confirm('Confirme nome, data de nascimento e CPF/IDS do paciente antes de preencher o formulário. Isso não salva nem movimenta leito.'))return;
  const ids=['mov-atendimento','mov-paciente','mov-nascimento','mov-sexo','mov-acao','mov-setor','mov-leito'];if(ids.some(k=>!$(k))){msg('Formulário de movimentação não disponível.');return}
  if(($('mov-paciente').value||$('mov-atendimento').value)&&!w.confirm('Substituir os dados ainda não salvos do formulário atual?'))return;
  clearImport();
  const home=[...nav.querySelectorAll('.nav-item')].find(n=>(n.getAttribute('onclick')||'').includes("'painel'"));w.switchTab('painel',home);
  if(!ready()||!available(sector,bed))return w.alert('Leito alterado. Confira o painel.');
  w.abrirHistoricoPacienteLeito(sector,bed);
  const drawer=$('hsj-drawer-wrap');if(!drawer||drawer.style.display!=='flex'||$('mov-setor').value!==sector||String($('mov-leito').value)!==String(bed)){w.alert('Não foi possível abrir o formulário desse leito. Nenhum registro foi salvo.');return}
  for(const id of ['mov-atendimento','mov-perfil-vaga','mov-origem','mov-convenio','mov-previsao-alta-paciente','mov-precaucao','mov-observacoes','mov-medico','mov-data-cirurgia','mov-procedimento']){if($(id))$(id).value=''}
  summary.replaceChildren();summary.style.display='block';textNode('strong','Importação JORDANA — confira antes de salvar',summary);
  fieldText(summary,'Paciente',p.patient_name);fieldText(summary,'Nascimento / sexo',[displayDate(p.birth_date),sexValue(p.sex)||'Não informado'].join(' / '));
  const r=reservations(p.map_reservations);fieldText(summary,'Especialidade / médico',[p.specialty,p.surgeon].filter(Boolean).join(' / '));fieldText(summary,'Procedimento / data',[p.procedure_name,displayDate(p.surgery_date),p.scheduled_time].filter(Boolean).join(' / '));fieldText(summary,'UTI / sangue / internação antecipada',[r.uti,r.sangue,r.early].join(' / '));
  const notice=textNode('p','Preenchendo formulário...',summary);notice.setAttribute('role','status');notice.style.fontWeight='600';
  textNode('p','Informe o prontuário real (obrigatório na admissão), perfil, convênio, origem e demais campos necessários. Nenhum dado foi gravado. CPF, IDS e telefone ficam disponíveis apenas na consulta do JORDANA.',summary);
  const draft={patient:p,action,sector,bed:String(bed),notice,touched:false};imported=draft;
  const reapply=textNode('button','Preencher dados novamente',summary);reapply.type='button';reapply.className='btn';reapply.style.marginRight='8px';reapply.onclick=()=>{if(!sameImportContext(draft))return w.alert('O leito ou a sessão mudou. Faça uma nova importação.');if(!w.confirm('Reaplicar nome, nascimento, sexo e ação importados para este mesmo leito? Confira a identidade antes de salvar.'))return;applyImport(draft);showImportState(draft)};
  const close=textNode('button','Limpar referência',summary);close.type='button';close.className='btn';close.onclick=clearImport;
  applyImport(draft);showImportState(draft);
  // Verificações limitadas à abertura: não sobrescrevem edição do operador,
  // não reabrem o painel e não executam nenhuma movimentação.
  for(const delay of [0,120,400,900,1600])w.setTimeout(()=>retryImport(draft),delay);
  $('mov-atendimento')?.focus();
 }
 async function fetchResults(params,append=false){if(!connected()){reset();msg('Conecte ao JORDANA novamente.');return}abort?.abort();abort=new AbortController();const signal=abort.signal,current=++epoch;query=params;if(!append){offset=0;$('hsjj-results').replaceChildren();$('hsjj-detail').replaceChildren()}$('hsjj-next').hidden=true;msg('Consultando registros...');try{const rows=await api('/rest/v1/rpc/hsj_sigma_buscar_jordana',{...params,p_offset:offset},token,signal);if(current!==epoch||!connected()||!tab.classList.contains('active'))return;if(!Array.isArray(rows))throw Error('Resposta inválida');const list=$('hsjj-results');for(const p of rows.slice(0,50)){const row=d.createElement('div');row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px;margin:6px 0;border:1px solid #dbe3ed;border-radius:8px;background:white';const col=d.createElement('div');textNode('strong',p.patient_name||'Nome não informado',col);textNode('p',[p.specialty,p.surgeon,displayDate(p.surgery_date),p.scheduled_time,p.patient_status].filter(Boolean).join(' • '),col);row.append(col);const b=textNode('button','Conferir / importar',row);b.className='btn';b.type='button';b.onclick=()=>showDetail(p);list.append(row)}msg(rows.length?'Resultados carregados. Confira a identidade antes de importar.':'Nenhum registro encontrado.');if(rows.length>50){offset+=50;$('hsjj-next').hidden=false}}catch(err){if(current!==epoch)return;if(err.status===401||err.status===403)reset();msg(err.message||'Falha na consulta.')} }
 $('hsjj-search').onsubmit=e=>{e.preventDefault();const mode=$('hsjj-mode').value,q=$('hsjj-term').value.trim();if(mode==='nome'&&q.length<3||mode==='cpf'&&q.replace(/\D/g,'').length!==11||mode==='ids'&&q.length<2){msg('Informe nome com ao menos 3 caracteres, CPF completo ou IDS.');return}fetchResults({p_mode:mode,p_query:q})};
 $('hsjj-map').onsubmit=e=>{e.preventDefault();const from=$('hsjj-from').value,to=$('hsjj-to').value;if(!iso(from)||!iso(to)||to<from||(new Date(to)-new Date(from))/86400000>31){msg('Informe período de até 32 dias.');return}fetchResults({p_mode:'mapa',p_from:from,p_to:to})};$('hsjj-next').onclick=()=>{if(query)fetchResults(query,true)};
 const oldSwitch=w.switchTab;w.switchTab=function(id,el){if(id===tab.id&&!auth())return;if(id!=='painel'&&imported)clearImport();if(id!==tab.id){clearResults();if(!token){$('hsjj-email').value='';$('hsjj-pass').value=''}}const result=oldSwitch.apply(this,arguments);closeDrawerOnJordana();return result};
 function onImportEdit(e){if(!imported||!e.isTrusted||!form.contains(e.target))return;const draft=imported;draft.touched=true;if(['mov-setor','mov-leito'].includes(e.target.id)){clearImport();return}showImportState(draft)}
 d.addEventListener('input',onImportEdit,true);d.addEventListener('change',onImportEdit,true);
 d.addEventListener('click',e=>{if(imported&&(e.target.closest?.('#hsj-bed-close')||e.target===$('hsj-drawer-wrap')))clearImport()},true);
 d.addEventListener('keydown',e=>{if(e.key==='Escape'&&imported)clearImport()},true);
 w.setInterval(()=>{if(imported){if(!sameImportContext(imported))clearImport();else showImportState(imported)}},1000);
 w.addEventListener('pagehide',reset);w.setInterval(sync,1500);reset();sync();return true
}
frame.addEventListener('load',install);install();const timer=setInterval(()=>{if(install())clearInterval(timer)},1000);setTimeout(()=>clearInterval(timer),30000);
})();
