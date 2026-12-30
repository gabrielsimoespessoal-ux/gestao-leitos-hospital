import {cycles,visual,eligible,candidates} from "./sigma-status-core-20261210.js?v=2";
const frame=document.getElementById("appFrame");
if(frame){
let ctx=null,epoch=0,writing=false;
const colors=[["Disponível","#13834e","▣"],["Ocupado","#dc2626","●"],["Reservado — masculino","#2563eb","♂"],["Reservado — feminino","#db2777","♀"],["Previsão de alta (ocupado)","#087c82","↗"],["Em higienização","#ea750b","✦"],["Aguardando higienização","#b88708","◷"],["Bloqueado / manutenção","#64748b","⚒"]];
function auth(w){return w.hsjAuthReady===true&&w.hsjSnapshotServidorConfirmado===true&&w.multiusuarioStatus==="sincronizado"&&w.navigator.onLine&&["Administrador","Operador"].includes(w.usuarioAtual?.perfil);}
function state(w){return {setoresData:w.setoresData,movimentacoesHistorico:w.movimentacoesHistorico};}
function node(d,tag,text){const n=d.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
async function refFor(w,c){const {doc}=w.firebaseModules;const hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(c.key)))].map(x=>x.toString(16).padStart(2,"0")).join("");return doc(w.db,"hospital","hsj_gestao_limpeza_v1_"+hash);}
function clearSubs(x){epoch++;for(const s of x.subs.values())try{s.unsub?.()}catch{}x.subs.clear();x.current=[];x.select.replaceChildren();x.btn.disabled=true;x.select.disabled=true;}
function install(w,d,grid){if(ctx)clearSubs(ctx);
const style=node(d,"style");style.textContent="#hsj-status-legenda{background:#fff;border:1px solid #dbe5ef;border-radius:9px;padding:10px 12px;margin-bottom:12px;color:#31465b;font-size:12px}#hsj-status-legenda[hidden]{display:none!important}#hsj-status-legenda .hsj-status-items{display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center;margin:6px 0}#hsj-status-legenda .hsj-status-item{display:inline-flex;gap:5px;align-items:center}#hsj-status-legenda .hsj-status-icon{width:19px;height:19px;display:inline-grid;place-items:center;color:white;border-radius:4px;font-weight:800}#hsj-status-legenda .hsj-status-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}#hsj-status-legenda select{max-width:100%;min-width:180px;padding:7px;border:1px solid #cbd5e1;border-radius:6px;background:white}#hsj-status-legenda button:disabled{opacity:.5;cursor:not-allowed}#painel-setores-detalhado .leito-pill[data-hsj-stage=limpando]{background:#ea750b!important;color:white!important}#painel-setores-detalhado .leito-pill[data-hsj-stage=aguarda]{background:#b88708!important;color:white!important}#painel-setores-detalhado .leito-pill[data-hsj-stage=limpeza-incerta]{background:#946920!important;color:white!important}#painel-setores-detalhado .leito-pill[data-hsj-stage=bloqueado]{background:#64748b!important;color:white!important}#painel-setores-detalhado .leito-pill[data-hsj-stage=alta]:not(:has(.reserva-prev-alta-v8)){background:#087c82!important;color:white!important}#painel-setores-detalhado .leito-pill[data-hsj-stage=alta] .prev-alta-badge-v14{background:#087c82!important;color:white!important}#painel-setores-detalhado .hsj-clean-mark{position:absolute;left:2px;top:1px;font-size:10px;line-height:1;color:white;pointer-events:none} @media print{#hsj-status-legenda .hsj-status-actions{display:none}}";d.head.append(style);
const bar=node(d,"div");bar.id="hsj-status-legenda";bar.hidden=true;bar.append(node(d,"strong","Status dos leitos"));const items=node(d,"div");items.className="hsj-status-items";for(const [label,color,icon] of colors){const span=node(d,"span");span.className="hsj-status-item";const mark=node(d,"i",icon);mark.className="hsj-status-icon";mark.style.background=color;span.append(mark,node(d,"span",label));items.append(span);}bar.append(items);
const actions=node(d,"div");actions.className="hsj-status-actions";const select=node(d,"select");select.setAttribute("aria-label","Leito aguardando higienização");const btn=node(d,"button","Iniciar higienização");btn.type="button";btn.className="btn";btn.style.background="#c65e09";btn.disabled=true;const note=node(d,"span","");note.setAttribute("role","status");actions.append(select,btn,note);bar.append(actions);grid.before(bar);
ctx={w,d,grid,bar,select,btn,note,subs:new Map(),current:[],signature:""};const x=ctx;select.onchange=()=>updateActions(x);btn.onclick=()=>start(x);}
function available(x,c){return c.eventAt===null||x.subs.get(c.key)?.status==="waiting";}
function updateActions(x){if(ctx!==x)return;const waiting=x.current.filter(c=>available(x,c));const sig=JSON.stringify(waiting.map(c=>c.key));if(x.signature!==sig||!x.select.options.length){const previous=x.select.value;x.select.replaceChildren();const blank=node(x.d,"option","Selecione o leito");blank.value="";x.select.append(blank);for(const c of waiting){const o=node(x.d,"option",c.sector+" · Leito "+c.bed+(c.eventAt===null?" (confirmar início)":""));o.value=c.key;x.select.append(o);}x.select.value=waiting.some(c=>c.key===previous)?previous:"";x.signature=sig;}x.select.disabled=!waiting.length||writing;x.btn.disabled=writing||!auth(x.w)||!waiting.some(c=>c.key===x.select.value);if(!writing){const old=waiting.filter(c=>c.eventAt===null).length,checking=x.current.filter(c=>c.eventAt!==null&&x.subs.get(c.key)?.status==null).length; x.note.textContent=waiting.length?waiting.length+" aguardando início"+(old?" · "+old+" sem horário anterior; confirme o início atual":"")+".":checking?"Verificando "+checking+" ciclo(s) no servidor. Se persistir, atualize o painel.":x.current.length?"Os leitos desta lista já estão em higienização.":"Nenhum leito vazio aguardando higienização. Clique em um leito disponível e escolha Aguardar higienização.";}}
async function subscribe(x,c){const e=epoch;const s={status:null,unsub:null};x.subs.set(c.key,s);try{const ref=await refFor(x.w,c);if(ctx!==x||e!==epoch||x.subs.get(c.key)!==s||!auth(x.w))return;s.unsub=x.w.firebaseModules.onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(ctx!==x||e!==epoch||x.subs.get(c.key)!==s)return;if(!auth(x.w)||snap.metadata?.fromCache||snap.metadata?.hasPendingWrites)s.status=null;else if(!snap.exists())s.status="waiting";else{const v=snap.data(),t=v.startedAt?.toMillis?.();s.status=v.schema===1&&v.cycleHash===ref.id.slice("hsj_gestao_limpeza_v1_".length)&&v.eventAt===c.eventAt&&Number.isFinite(t)&&t>=c.eventAt&&t<=Date.now()+60000?"started":null;}paint(x);updateActions(x);},()=>{s.status=null;paint(x);updateActions(x);});}catch{s.status=null;}}
function paint(x){if(ctx!==x)return;const {w,grid}=x;if(!auth(w))return;const base=w.basePacientesCadastrados||{},by=new Map(x.current.map(c=>[JSON.stringify([c.sector,c.bed]),c]));for(const card of grid.querySelectorAll(".sector-box")){const name=card.querySelector(".sector-title-row h3")?.textContent.trim();const sector=(w.setoresData||[]).find(s=>String(s.nome).trim()===name);if(!sector)continue;for(const p of card.querySelectorAll(".leito-pill")){const n=String(p.dataset.recoverBed||p.firstChild?.textContent||"").trim();const l=(sector.leitos||[]).find(b=>String(b.n)===n);if(!l)continue;const c=by.get(JSON.stringify([sector.nome,n]));const stage=visual(l,base[l.prontuario],c?(c.eventAt===null?"waiting":x.subs.get(c.key)?.status):null);if(p.dataset.hsjStage!==stage)p.dataset.hsjStage=stage;const mark=stage==="limpando"?"✦":stage==="aguarda"?"◷":stage==="limpeza-incerta"?"?":"";let b=p.querySelector(".hsj-clean-mark");if(mark){if(!b){b=node(x.d,"span");b.className="hsj-clean-mark";b.setAttribute("aria-hidden","true");p.append(b);}if(b.textContent!==mark)b.textContent=mark;}else b?.remove();
const tag={limpando:"Em higienização",aguarda:"Aguardando higienização", "limpeza-incerta":"Higienização: etapa não confirmada"}[stage];if(tag){const prior=String(p.title||"").replace(/ — (Em higienização|Aguardando higienização|Higienização: etapa não confirmada)$/,"");p.title=prior+" — "+tag;}
}}}
// O SDK Firestore roda no iframe. Objetos literais do documento pai não são aceitos como objetos simples pelo SDK do iframe.
function firestoreRecord(w,fields){return w.Object.assign(new w.Object(),fields);}
async function start(x,direct=null){if(writing||ctx!==x||!auth(x.w))return;const c=direct||x.current.find(c=>c.key===x.select.value);if(!c||!available(x,c))return;const w=x.w;if(!w.confirm("Registrar início da higienização do leito "+c.bed+" de "+c.sector+"? O leito continuará indisponível."+(c.eventAt===null?" Não há horário anterior confirmado: será registrado somente o início atual.":"")))return;const actor=String(w.usuarioAtual?.nome||"").trim();if(actor.length<3){w.alert("Identifique o responsável no perfil.");return;}writing=true;updateActions(x);const e=epoch;try{const m=w.firebaseModules,main=m.doc(w.db,"hospital","dados"),at=Date.now(),iso=new Date(at).toISOString();if(e!==epoch||!auth(w))throw Error("Sessão alterada.");await m.runTransaction(w.db,async tx=>{
const a=await tx.get(main);if(e!==epoch||ctx!==x||!auth(w))throw Error("Sessão alterada.");if(!a.exists())throw Error("Base indisponível.");const data=a.data();if(!eligible(data).some(z=>z.sector===c.sector&&z.bed===c.bed))throw Error("Leito não está vazio aguardando higienização. Atualize.");
let current=cycles(data,Date.now()).find(z=>z.sector===c.sector&&z.bed===c.bed);
if(!current){const refs=data._historicoArquivo?.movimentacoes||[];if(!Array.isArray(refs)||refs.length>100||refs.some(id=>typeof id!=="string"||!/^hsj_arquivo_mov_[A-Za-z0-9_-]+$/.test(id)))throw Error("Histórico arquivado não conferido. Solicite revisão administrativa.");
const archived=await Promise.all([...new Set(refs)].map(id=>tx.get(m.doc(w.db,"hospital",id))));if(archived.some(v=>!v.exists()||!Array.isArray(v.data().registros)))throw Error("Histórico arquivado incompleto.");
current=cycles({...data,movimentacoesHistorico:[...(data.movimentacoesHistorico||[]),...archived.flatMap(v=>v.data().registros)]},Date.now()).find(z=>z.sector===c.sector&&z.bed===c.bed);}
if(c.eventAt!==null&&(!current||current.key!==c.key))throw Error("Ciclo alterado. Atualize.");
if(c.eventAt===null&&current)throw Error("Foi localizado um ciclo anterior. Atualize o painel antes de iniciar.");
const recover=!current;const cycle=current||{sector:c.sector,bed:c.bed,eventAt:at,key:JSON.stringify([c.sector,c.bed,at])};const ref=await refFor(w,cycle),old=await tx.get(ref);
if(e!==epoch||ctx!==x||!auth(w))throw Error("Sessão alterada.");if(old.exists())throw Error("Início já registrado. Atualize.");
if(recover){if(!Array.isArray(data.movimentacoesHistorico))throw Error("Histórico principal inválido.");const dt=new Date(at),hora=dt.toLocaleTimeString("pt-BR",{timeZone:"America/Maceio",hour:"2-digit",minute:"2-digit"}),txt=dt.toLocaleDateString("pt-BR",{timeZone:"America/Maceio"})+" "+hora;const entry={data:txt,dataIso:iso,hora,atendimento:"-",nascimento:"",paciente:"Gestão de Leito",setor:c.sector+" (Leito "+c.bed+")",origem:c.sector,destino:c.sector,perfil:"Gestão de Leitos",convenio:"-",acao:"Aguardando Higienização",dataDesfecho:txt,dataDesfechoObj:iso,contabilizarIndicadores:false,observacao:"Confirmação da etapa atual sem horário anterior validado",usuario:actor};const rev=Number(data._meta?.revision||0);if(!Number.isSafeInteger(rev)||rev<0)throw Error("Revisão inválida.");const nextHistory=w.Array.from(data.movimentacoesHistorico);nextHistory.unshift(firestoreRecord(w,entry));if(new TextEncoder().encode(JSON.stringify({...data,movimentacoesHistorico:nextHistory})).length>850000)throw Error("Documento central próximo do limite. Solicite manutenção.");
const meta=firestoreRecord(w,{...(data._meta||{}),revision:rev+1,previousRevision:rev,updatedAt:iso,editor:actor,safeguards:"registro-higienizacao-sem-alterar-leito"});tx.update(main,firestoreRecord(w,{movimentacoesHistorico:nextHistory,_meta:meta}));}
tx.set(ref,firestoreRecord(w,{schema:1,cycleHash:ref.id.slice("hsj_gestao_limpeza_v1_".length),eventAt:cycle.eventAt,actor,startedAt:m.serverTimestamp(),historicoReconstituido:recover}));});if(ctx===x&&e===epoch)w.alert("Início registrado. O leito permanece indisponível até a liberação pelo fluxo original.");}catch(err){if(ctx===x&&e===epoch)w.alert("Não foi possível confirmar o início: "+(err.message||"Verifique a conexão."));}finally{writing=false;if(ctx===x){updateActions(x);updateDrawer(x);}}}

// Ações de higienização no próprio gerenciador, usando o leito exibido.
function drawerBed(x){
 const d=x.d,w=x.w,wrap=d.getElementById("hsj-drawer-wrap");
 if(!wrap||wrap.style.display!=="flex")return null;
 const setor=d.getElementById("mov-setor")?.value,numero=d.getElementById("mov-leito")?.value;
 const title=d.getElementById("hsj-bed-title")?.textContent?.trim(),desc=d.getElementById("hsj-bed-desc")?.textContent?.trim();
 const s=(w.setoresData||[]).find(v=>v.nome===setor),l=s?.leitos?.find(v=>String(v.n)===String(numero));
 if(!s||!l||title!=="Gerenciar leito "+String(l.n)||!desc?.startsWith(s.nome+" · "))return null;
 if(s.virtual||l.virtual||/ESPERA VIRTUAL|SALAS OPERAT[OÓ]RIAS|^SRPA$|^URG[EÊ]NCIA PARTICULAR$/i.test(s.nome))return null;
 if(String(l.prontuario||"").trim()||String(l.paciente||"").trim()||l.reservaPrevAlta)return null;
 return {sector:s.nome,bed:String(l.n),status:l.status};
}
async function queueCleaning(x,target){
 if(writing||ctx!==x||!auth(x.w)||typeof x.w.executarStatusLeitoAtomico!=="function")return;
 const actual=drawerBed(x);if(!actual||actual.sector!==target.sector||actual.bed!==target.bed||actual.status!=="disponivel")return;
 const w=x.w,actor=String(w.usuarioAtual?.nome||"").trim();if(actor.length<3){w.alert("Identifique o responsável no perfil.");return;}
 if(!w.confirm("Colocar o leito "+actual.bed+" de "+actual.sector+" em aguardando higienização? Ele ficará indisponível até a liberação."))return;
 writing=true;updateActions(x);updateDrawer(x);
 try{
  const out=await w.executarStatusLeitoAtomico({setor:actual.sector,leito:actual.bed,statusDestino:"higienizacao",statusEsperado:"disponivel",usuario:actor});
  if(!out?.ok||out.status!=="higienizacao")throw Error("A gravação não foi confirmada.");
  if(ctx===x&&auth(w)){w.alert("Leito colocado em aguardando higienização. Aguarde a sincronização do painel e use Iniciar higienização.");}
 }catch(e){if(ctx===x)w.alert("Não foi possível registrar a espera: "+(e.message||"Verifique a conexão."));}
 finally{writing=false;if(ctx===x){updateActions(x);updateDrawer(x);}}
}
async function releaseCleaning(x,target){
 if(writing||ctx!==x||!auth(x.w)||typeof x.w.executarStatusLeitoAtomico!=="function")return;
 const actual=drawerBed(x);
 if(!actual||actual.sector!==target.sector||actual.bed!==target.bed||actual.status!=="higienizacao")return;
 const w=x.w,actor=String(w.usuarioAtual?.nome||"").trim();
 if(actor.length<3){w.alert("Identifique o responsável no perfil.");return;}
 if(!w.confirm("Confirma que o leito "+actual.bed+" de "+actual.sector+" está higienizado e pode ser disponibilizado?"))return;
 writing=true;updateActions(x);updateDrawer(x);
 try{
  const out=await w.executarStatusLeitoAtomico({setor:actual.sector,leito:actual.bed,statusDestino:"disponivel",statusEsperado:"higienizacao",usuario:actor});
  if(!out?.ok||out.status!=="disponivel")throw Error("A gravação não foi confirmada.");
  if(ctx===x&&auth(w)){const wrap=x.d.getElementById("hsj-drawer-wrap");if(wrap)wrap.style.display="none";w.alert("Liberação confirmada no banco central. O leito está disponível.");}
 }catch(e){if(ctx===x)w.alert("Não foi possível liberar o leito: "+(e.message||"Verifique a conexão."));}
 finally{writing=false;if(ctx===x){updateActions(x);updateDrawer(x);}}
}
function updateDrawer(x){
 const set=(el,k,v)=>{if(el[k]!==v)el[k]=v};
 const d=x.d,body=d.getElementById("hsj-drawer-body"),wrap=d.getElementById("hsj-drawer-wrap"),form=d.getElementById("box-form-mov");
 if(!body||!wrap||!form)return;
 let area=d.getElementById("hsj-drawer-cleaning");
 if(!area){area=node(d,"div");area.id="hsj-drawer-cleaning";area.style.cssText="margin:10px 0 12px;padding:10px;border:1px solid #dbe5ef;border-radius:8px;background:#f8fafc;display:none;gap:8px;flex-wrap:wrap;align-items:center";const b=node(d,"button","Aguardar higienização");b.type="button";b.id="hsj-drawer-wait-clean";b.className="btn";b.style.background="#b88708";const a=node(d,"button","Iniciar higienização");a.type="button";a.id="hsj-drawer-start-clean";a.className="btn";a.style.background="#ea750b";const note=node(d,"span","");note.id="hsj-drawer-clean-note";note.style.cssText="font-size:12px;color:#536b80";note.setAttribute("role","status");const release=node(d,"button","Concluir higienização / Liberar leito");release.type="button";release.id="hsj-drawer-release-clean";release.className="btn";release.style.background="#13834e";area.append(b,a,release,note);(form.querySelector('#sigma-mov-grade')||form.querySelector('.form-grid')||form).after(area);
 // A opção original Liberar Leito no Salvar / Executar utiliza a mesma operação segura,
 // sem encaminhar leito vazio às validações de cadastro de paciente.
 form.addEventListener("click",ev=>{
  const button=ev.target.closest?.('button[onclick*="executarMovimentacaoLeito"]');
  if(!button||!form.contains(button)||d.getElementById("mov-acao")?.value!=="Disponível")return;
  const cur=drawerBed(x);
  if(cur?.status==="higienizacao"){ev.preventDefault();ev.stopImmediatePropagation();releaseCleaning(x,cur);}
 },true);
 }
 const b=d.getElementById("hsj-drawer-wait-clean"),a=d.getElementById("hsj-drawer-start-clean"),release=d.getElementById("hsj-drawer-release-clean"),note=d.getElementById("hsj-drawer-clean-note"),target=drawerBed(x);
 const enabled=auth(x.w)&&target&&["disponivel","higienizacao"].includes(target.status);
 set(area.style,'display',enabled?"flex":"none");if(!enabled)return;
 const c=x.current.find(c=>c.sector===target.sector&&c.bed===target.bed);
 set(b.style,'display',target.status==="disponivel"?"inline-block":"none");set(b,'disabled',writing||typeof x.w.executarStatusLeitoAtomico!=="function");
 set(a.style,'display',target.status==="higienizacao"&&!(c&&x.subs.get(c.key)?.status==="started")?"inline-block":"none");set(a,'disabled',writing||!c||!available(x,c));set(release.style,'display',target.status==="higienizacao"?"inline-block":"none");set(release,'disabled',writing||typeof x.w.executarStatusLeitoAtomico!=="function");release.onclick=()=>releaseCleaning(x,target);
 b.onclick=()=>queueCleaning(x,target);a.onclick=()=>{const current=drawerBed(x);if(current?.sector===target.sector&&current?.bed===target.bed&&current.status==="higienizacao"&&c)start(x,c);};
 set(note,'textContent',target.status==="disponivel"?"Leito "+target.bed+" · Sem cadastro de paciente.":c&&x.subs.get(c.key)?.status==="started"?"Higienização em andamento. Confirme a conclusão para liberar o leito.":c&&available(x,c)?"Leito "+target.bed+" · Confirme o início da limpeza.":"Aguardando confirmação do servidor.");
}

function tick(){try{const w=frame.contentWindow,d=frame.contentDocument,grid=d?.getElementById("painel-setores-detalhado");if(!w||!d||!grid)return;if(!ctx||ctx.d!==d||ctx.grid!==grid)install(w,d,grid);const x=ctx;const ok=auth(w)&&w.firebaseModules?.onSnapshot&&w.firebaseModules?.serverTimestamp&&w.firebaseModules?.runTransaction&&Array.isArray(w.setoresData)&&!d.hidden;if(!ok){x.bar.hidden=true;const drawer=x.d.getElementById("hsj-drawer-cleaning");if(drawer)drawer.style.display="none";if(x.subs.size||x.current.length)clearSubs(x);for(const p of grid.querySelectorAll("[data-hsj-stage]")){delete p.dataset.hsjStage;p.querySelector(".hsj-clean-mark")?.remove();}return;}x.bar.hidden=false;const current=candidates(state(w),Date.now());const selected=current.length<=60?current:[];x.current=selected;const keys=new Set(selected.map(c=>c.key));for(const [k,s] of x.subs){if(!keys.has(k)){s.unsub?.();x.subs.delete(k);}}for(const c of selected)if(c.eventAt!==null&&!x.subs.has(c.key))subscribe(x,c);paint(x);updateActions(x);updateDrawer(x);if(current.length>60)x.note.textContent="Limite de ciclos excedido; consulte a gestão original."; }catch{if(ctx){ctx.bar.hidden=true;if(ctx.subs.size)clearSubs(ctx);}}}
frame.addEventListener("load",tick);const timer=setInterval(tick,1500);window.addEventListener("pagehide",()=>{clearInterval(timer);if(ctx)clearSubs(ctx);},{once:true});tick();
}

