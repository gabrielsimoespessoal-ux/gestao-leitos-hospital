import {calculate,monthly} from "./sigma-intelligence-core-20261210.js";
const BED_MS=30000,IND_MS=5000;
const limits={cardio:24,transfer:48,clean:1,stay:10};
const tz="America/Maceio";
const dateFmt=new Intl.DateTimeFormat("en-CA",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"});
function day(t){const p=Object.fromEntries(dateFmt.formatToParts(t).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
const num=n=>n==null||!Number.isFinite(n)?"N/D":n.toLocaleString("pt-BR",{maximumFractionDigits:1});
function metrics(w,now){
 const m=calculate({setoresData:w.setoresData,basePacientesCadastrados:w.basePacientesCadastrados,transferenciasAtivas:w.transferenciasAtivas},null,w.movimentacoesHistorico||[],now,limits);
 const c=typeof w.hsjSigmaCardioMonitor==="function"?w.hsjSigmaCardioMonitor():null;
 const today=day(now),from=today.slice(0,8)+"01";
 const h=w.hsjArquivoHistoricoStatus?.pronto===true&&Array.isArray(w.movimentacoesHistorico)?monthly(w.movimentacoesHistorico,null,[],from,today,m.sectors):null;
 return {now,from,today,cards:[
 ["Ocupação atual",m.rate==null?"N/D":num(m.rate)+"%",m.occ+" de "+m.cap+" operacionais","blue"],
 ["Leitos disponíveis",num(m.free),"UTI: "+num(m.utiFree)+" livres","green"],
 ["Transferências pendentes",num(m.transferCount),"Regulação · situação atual","amber"],
 ["Cardiologia pendente",num(c?.total),c?num(c.over24)+" com espera ≥24h":"Fonte não confirmada","red"],
 ["Admissões no mês",num(h?.admissions),"Movimentações contabilizadas","blue"],
 ["Saídas elegíveis no mês",num(h?.exits),"Altas, óbitos e transferências elegíveis","blue"],
 ["Permanência média das saídas",h?.stay==null?"N/D":num(h.stay)+" d",h?num(h.stayN)+" saídas com datas válidas":"Histórico não confirmado","blue"],
 ["Leitos em higienização",num(m.clean),num(m.res)+" reservados · "+num(m.blocked)+" bloqueados","amber"]
 ]};
}
function phaseAt(elapsed){return elapsed%(BED_MS+IND_MS)<BED_MS?"beds":"indicators";}
const frame=document.getElementById("appFrame");
function setup(){
 const screen=document.getElementById("hsj-tv-screen"),header=screen?.querySelector(".tv-header"),controls=screen?.querySelector(".tv-controls");if(!frame||!screen||!header||!controls)return false;if(screen.querySelector("#hsj-tv-indicator-slide"))return true;
 const style=document.createElement("style");style.textContent=`
#hsj-tv-indicator-slide[hidden]{display:none!important}
#hsj-tv-indicator-slide{position:absolute;left:clamp(8px,1vh,16px);right:clamp(8px,1vh,16px);bottom:clamp(8px,1vh,16px);z-index:30;background:#0b1728;border:1px solid #3a5574;border-radius:12px;display:flex;flex-direction:column;padding:clamp(10px,2vh,24px);gap:clamp(6px,1.2vh,16px);overflow:hidden;color:#edf4ff}
#hsj-tv-indicator-slide .ti-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex:0 0 auto}
#hsj-tv-indicator-slide .ti-title{font-size:clamp(20px,2.7vw,48px);font-weight:850;line-height:1.05}
#hsj-tv-indicator-slide .ti-sub{font-size:clamp(10px,1.1vw,20px);color:#b6cbdf}
#hsj-tv-indicator-slide .ti-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:clamp(6px,1vw,18px);flex:1;min-height:0}
#hsj-tv-indicator-slide .ti-card{display:flex;flex-direction:column;justify-content:center;gap:clamp(3px,.7vh,12px);padding:clamp(6px,1.3vw,20px);background:#172b42;border:1px solid #426581;border-top:5px solid #55b8e8;border-radius:10px;min-width:0;min-height:0;overflow:hidden}
#hsj-tv-indicator-slide .ti-card[data-tone=green]{border-top-color:#61d3a0}
#hsj-tv-indicator-slide .ti-card[data-tone=amber]{border-top-color:#ffd078}
#hsj-tv-indicator-slide .ti-card[data-tone=red]{border-top-color:#ff8298}
#hsj-tv-indicator-slide .ti-card span{font-size:clamp(10px,1.5vw,25px);font-weight:700;line-height:1.15;color:#c7d9ea}
#hsj-tv-indicator-slide .ti-card strong{font-size:clamp(24px,min(5vw,8vh),90px);font-weight:850;line-height:1.08;font-variant-numeric:tabular-nums}
#hsj-tv-indicator-slide .ti-card small{font-size:clamp(9px,1vw,17px);color:#b6cbdf;line-height:1.15}
#hsj-tv-indicator-slide .ti-foot{font-size:clamp(9px,1vw,16px);color:#b6cbdf;flex:0 0 auto}
#hsj-tv-slide-countdown{font-size:11px;color:#b6cbdf;white-space:nowrap;font-variant-numeric:tabular-nums}
@media(max-width:700px){#hsj-tv-indicator-slide .ti-grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr))}#hsj-tv-indicator-slide .ti-card strong{font-size:clamp(18px,5vh,42px)}#hsj-tv-slide-countdown{display:none}}
`;document.head.append(style);
 const slide=document.createElement("section");slide.id="hsj-tv-indicator-slide";slide.hidden=true;slide.setAttribute("aria-label","Indicadores gerenciais do NIR");
 slide.innerHTML='<div class="ti-head"><div><div class="ti-title">Principais indicadores</div><div class="ti-sub">NIR · Hospital São José</div></div><div class="ti-sub" id="hsj-tv-indicator-date"></div></div><div class="ti-grid" id="hsj-tv-indicator-grid"></div><div class="ti-foot" id="hsj-tv-indicator-status"></div>';
 screen.append(slide);
 const pause=document.createElement("button");pause.type="button";pause.textContent="⏸ Alternância";pause.title="Pausar ou retomar alternância automática";pause.setAttribute("aria-pressed","false");
 const countdown=document.createElement("span");countdown.id="hsj-tv-slide-countdown";controls.prepend(countdown,pause);
 const grid=slide.querySelector("#hsj-tv-indicator-grid"),label=slide.querySelector("#hsj-tv-indicator-date"),status=slide.querySelector("#hsj-tv-indicator-status");
 let started=null,phase="beds",paused=false,lastRender=0,hold=false;
 function showBeds(){phase="beds";slide.hidden=true;grid.replaceChildren();label.textContent="";status.textContent="";}
 function layout(){slide.style.top=Math.ceil(header.getBoundingClientRect().bottom-screen.getBoundingClientRect().top+6)+"px";}
 function renderIndicators(){grid.replaceChildren();const now=Date.now();let w;try{w=frame.contentWindow;if(!w?.hsjAuthReady||w.hsjSnapshotServidorConfirmado!==true||w.multiusuarioStatus!=="sincronizado"||!w.navigator.onLine||!["Administrador","Operador"].includes(w.usuarioAtual?.perfil))throw Error("Fonte indisponível");const m=metrics(w,now);for(const [name,value,note,tone] of m.cards){const box=document.createElement("article");box.className="ti-card";box.dataset.tone=tone;for(const [tag,text] of [["span",name],["strong",value],["small",note]]){const n=document.createElement(tag);n.textContent=text;box.append(n);}grid.append(box);}label.textContent="Mês: "+m.from.split("-").reverse().join("/")+" a "+m.today.split("-").reverse().join("/");status.textContent="Dados confirmados às "+new Date(now).toLocaleTimeString("pt-BR",{timeZone:tz})+" · Indicadores agregados · Sem dados nominais";}catch{label.textContent="";status.textContent="Indicadores indisponíveis: aguardando confirmação da base no servidor.";const msg=document.createElement("p");msg.textContent="Aguardando sincronização do SIGMA…";grid.append(msg);}lastRender=now;}
 function reset(){started=performance.now();showBeds();}
 function tick(){
  if(!screen.classList.contains("active")||document.hidden){if(started!==null){started=null;showBeds();}countdown.textContent="";return;}
  if(started===null){paused=false;hold=false;pause.textContent="⏸ Alternância";pause.setAttribute("aria-pressed","false");reset();}
  const editing=!!screen.querySelector("#hsj-tv-observacoes")?.contains(document.activeElement);
  if(editing){hold=true;showBeds();countdown.textContent="Em edição";return;}
  if(hold){hold=false;reset();}
  if(paused){showBeds();countdown.textContent="Pausada";return;}
  const elapsed=performance.now()-started,within=elapsed%(BED_MS+IND_MS),next=phaseAt(elapsed);
  if(next==="indicators"){if(phase!==next){phase=next;layout();renderIndicators();slide.hidden=false;}else if(Date.now()-lastRender>=1000)renderIndicators();countdown.textContent="Leitos em "+Math.ceil((BED_MS+IND_MS-within)/1000)+"s";}
  else{if(phase!==next)showBeds();countdown.textContent="Indicadores em "+Math.ceil((BED_MS-within)/1000)+"s";}
 }
 pause.onclick=()=>{paused=!paused;pause.textContent=paused?"▶ Retomar":"⏸ Alternância";pause.setAttribute("aria-pressed",String(paused));reset();tick();};
 new MutationObserver(tick).observe(screen,{attributes:true,attributeFilter:["class"]});
 window.addEventListener("resize",layout);document.addEventListener("fullscreenchange",layout);document.addEventListener("visibilitychange",tick);
 const timer=setInterval(tick,150);window.addEventListener("pagehide",()=>clearInterval(timer),{once:true});tick();return true;
}
if(!setup()){let attempts=0;const timer=setInterval(()=>{if(setup()||++attempts>120)clearInterval(timer)},250);}
