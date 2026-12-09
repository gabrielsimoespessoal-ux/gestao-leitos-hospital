/* SIGMA: ponte gratuita de cardiologia. Executa somente no painel administrativo autenticado. */
import { getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth,onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore,doc,collection,query,where,limit,onSnapshot,runTransaction,serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
const ADMIN='1ryCbJM0KvNSRCaPbzgGM4gcM7v2', SOL='Y6GJpmY27RPJ0xQ6AOoCbHXCiql2';
const app=getApp(),auth=getAuth(app),db=getFirestore(app);
const hospital=doc(db,'hospital','dados'),directory=doc(db,'cardio_diretorio','atual'),mapping=doc(db,'cardio_privado','atual');
const clean=x=>String(x??'').trim().replace(/\s+/g,' ');
const norm=x=>clean(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const initials=x=>clean(x).split(' ').filter(Boolean).map(p=>Array.from(p)[0].toLocaleUpperCase('pt-BR')+'.').join(' ');
function occupied(data){
 if(!Array.isArray(data?.setoresData))throw Error('Lista de leitos inválida');
 return data.setoresData.flatMap(s=>!s||s.virtual||/ESPERA VIRTUAL|SALAS OPERATORIAS|^SRPA$/.test(norm(s.nome))||!Array.isArray(s.leitos)?[]:s.leitos.filter(l=>l&&!l.virtual&&l.status==='ocupado'&&l.n!=null&&clean(l.paciente)&&clean(l.prontuario)).map(l=>({setor:clean(s.nome),leito:String(l.n),paciente:clean(l.paciente),atendimento:clean(l.prontuario)})));
}
const key=b=>JSON.stringify([b.setor,b.leito,b.paciente,b.atendimento]);
const revision=d=>d?._meta?.revision??0;
const signature=(entries,fields)=>JSON.stringify(Object.keys(entries||{}).sort().map(id=>[id,...fields.map(f=>entries[id][f])]));
let subscriptions=[],timer=null,job=null,lastSync=0,lastAttempt=0,dirty=false,pending=new Set(),processing=false,active=false,retry=null;
function status(msg,err=false){window.hsjCardioSparkStatus={mensagem:msg,erro:err};const el=document.getElementById('hsj-cardio-spark-status');if(el){el.textContent=msg;el.style.color=err?'#a52c35':'#176a50'}}
function badge(){const tab=document.getElementById('cardiologia');if(!tab||document.getElementById('hsj-cardio-spark-status'))return;const e=document.createElement('p');e.id='hsj-cardio-spark-status';e.setAttribute('role','status');e.style.cssText='padding:10px 12px;background:#eef7fb;border-radius:8px;font-size:13px';tab.insertBefore(e,tab.firstChild);status(window.hsjCardioSparkStatus?.mensagem||'Integração externa: inicializando...',window.hsjCardioSparkStatus?.erro);}
async function sync(){
 if(!active)return;
 if(job){dirty=true;return job;}
 lastAttempt=Date.now();dirty=false;
 job=runTransaction(db,async tx=>{
  const live=await tx.get(hospital),old=await tx.get(mapping),pub=await tx.get(directory);
  if(!live.exists())throw Error('Base de leitos indisponível');
  const data=live.data(),beds=occupied(data),prior=old.data()?.entries||{},existing=new Map(Object.entries(prior).map(([id,b])=>[key(b),id]));
  const entries={},publicEntries={};
  for(const b of beds){const id=existing.get(key(b))||crypto.randomUUID();entries[id]=b;publicEntries[id]={setor:b.setor,leito:b.leito,iniciais:initials(b.paciente)}}
  const p=pub.data(),privateChanged=signature(prior,['setor','leito','paciente','atendimento'])!==signature(entries,['setor','leito','paciente','atendimento']),changed=privateChanged||signature(p?.entries,['setor','leito','iniciais'])!==signature(publicEntries,['setor','leito','iniciais'])||p?.revision!==revision(data);
  if(changed||!p?.updatedAt||Date.now()-p.updatedAt.toMillis()>120000){
   if(privateChanged||!old.exists())tx.set(mapping,{entries});
   tx.set(directory,{entries:publicEntries,revision:revision(data),updatedAt:serverTimestamp()});
  }
 }).then(()=>{lastSync=Date.now();status('Integração externa: lista de leitos sincronizada.');}).catch(()=>status('Integração externa: sincronização indisponível. Confira conexão e regras do Firestore.',true)).finally(()=>{job=null});
 return job;
}
async function process(id){
 await runTransaction(db,async tx=>{
  const inbox=doc(db,'cardio_fila',id),receipt=doc(db,'cardio_recibos',id),out=doc(db,'solicitacoes_especialidades','ext_'+id);
  const req=await tx.get(inbox),priv=await tx.get(mapping),live=await tx.get(hospital),previous=await tx.get(out);
  if(!req.exists()||req.data().status!=='pendente')return;
  const p=req.data(),b=priv.data()?.entries?.[p.selectionId],valid=live.exists()&&b&&occupied(live.data()).some(x=>key(x)===key(b));
  let result='rejeitada',detail='Paciente ou leito alterado. Atualize a lista e envie novamente.';
  if(previous.exists()){result='integrada';detail='Solicitação integrada ao painel.'}
  else if(p.uid===SOL&&valid&&['ECOTT','Avaliação da cardiologia','ECOTT + Avaliação da cardiologia'].includes(p.tipoAvaliacao)){
   tx.set(out,{especialidade:'Cardiologia',tipoAvaliacao:p.tipoAvaliacao,dataSolicitacao:p.dataSolicitacao,paciente:b.paciente,leito:b.leito,setor:b.setor,atendimento:b.atendimento,solicitante:p.solicitante,funcao:p.funcao,motivo:p.motivo,status:'Enviada',origem:'Formulário externo SIGMA',criadoEm:serverTimestamp(),recebidoEm:p.criadoEm,uidSolicitante:p.uid});
   result='integrada';detail='Solicitação integrada ao painel.';
  }
  tx.update(inbox,{status:result,processadoEm:serverTimestamp()});
  tx.set(receipt,{uid:p.uid,status:result,mensagem:detail,atualizadoEm:serverTimestamp()});
 });
}
async function drain(){
 if(!active||processing||!pending.size)return;processing=true;
 try{for(const id of [...pending]){if(!active)break;try{await process(id);pending.delete(id)}catch{status('Integração externa: há pedidos aguardando reprocessamento.',true);break}}}
 finally{processing=false;if(active&&pending.size&&!retry)retry=setTimeout(()=>{retry=null;drain()},5000)}
}
function stop(){active=false;subscriptions.forEach(f=>f());subscriptions=[];clearInterval(timer);clearTimeout(retry);retry=null;pending.clear();}
onAuthStateChanged(auth,user=>{
 stop();if(user?.uid!==ADMIN)return;active=true;
 subscriptions.push(onSnapshot(hospital,{includeMetadataChanges:true},s=>{if(s.exists()&&!s.metadata.fromCache&&!s.metadata.hasPendingWrites)sync()},()=>status('Integração externa: base indisponível.',true)));
 subscriptions.push(onSnapshot(query(collection(db,'cardio_fila'),where('status','==','pendente'),limit(50)),{includeMetadataChanges:true},s=>{if(s.metadata.fromCache)return;s.docs.forEach(d=>pending.add(d.id));drain()},()=>status('Integração externa: fila indisponível.',true)));
 timer=setInterval(()=>{badge();if((dirty&&Date.now()-lastAttempt>5000)||(Date.now()-lastSync>120000&&Date.now()-lastAttempt>30000))sync();drain()},5000);
 sync();
});
