function norm(v){return String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toUpperCase();}
function instant(v){if(!v)return null;if(typeof v.toMillis==="function")return v.toMillis();if(typeof v.seconds==="number")return v.seconds*1000+Math.floor((v.nanoseconds||0)/1e6);if(typeof v==="string"){if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(v))v+="-03:00";else if(!/^\d{4}-\d{2}-\d{2}T/.test(v))return null;}const d=new Date(v).getTime();return Number.isFinite(d)?d:null;}
function effective(s){const n=norm(s.nome);return !s.virtual&&!n.includes("ESPERA VIRTUAL")&&!n.includes("SALAS OPERATORIAS")&&!["SRPA","URGENCIA PARTICULAR"].includes(n);}
function eventTime(m){return instant(m.dataDesfechoObj)||instant(m.dataIso);}
function eventKey(m){return JSON.stringify([m.atendimento||"",m.dataIso||m.data||"",m.acao||"",m.setor||"",m.paciente||""]);}
function dedup(ms){return [...new Map(ms.map(m=>[eventKey(m),m])).values()];}
function bedKey(s,n){return String(s)+" (Leito "+String(n)+")";}
function calculate(data,cardio,history,now,limits,plans={}){
 if(!Array.isArray(data.setoresData)||!data.setoresData.length)throw Error("Estrutura de leitos não confirmada.");
 const sectors=[],patients=[],beds=[],pending=[],activeIds=new Set();const base=data.basePacientesCadastrados||{},ms=Array.isArray(history)?history:[],latest=new Map();
 for(const m of ms){const t=eventTime(m);if(t!==null&&t<=now&&m.setor&&(!latest.has(m.setor)||latest.get(m.setor).t<t))latest.set(m.setor,{m,t});}
 let cap=0,occ=0,free=0,res=0,blocked=0,clean=0,unknown=0,utiFree=0,virtual=0;
 for(const s of data.setoresData){if(!Array.isArray(s.leitos))throw Error("Setor inválido.");if(!effective(s)){if(s.virtual||norm(s.nome).includes("ESPERA VIRTUAL"))virtual+=s.leitos.filter(l=>["ocupado","reservado"].includes(l.status)).length;continue;}
  const x={name:s.nome,total:0,cap:0,occ:0,free:0,res:0,blocked:0,clean:0,unknown:0};for(const l of s.leitos){if(l.virtual)continue;x.total++;const p=base[String(l.prontuario||"")]||{},id=String(l.prontuario||"").trim(),admit=instant(p.dataAdmissao),episode=id&&admit!==null&&admit<=now?JSON.stringify([id,admit]):null,plan=episode?plans[episode]:null;const forecast=instant(plan?.forecast||p.previsaoAlta),status=l.status;let visual=status;
   if(status==="bloqueado")x.blocked++;else{x.cap++;if(status==="ocupado")x.occ++;else if(status==="disponivel")x.free++;else if(status==="reservado")x.res++;else if(status==="higienizacao")x.clean++;else x.unknown++;}
   if(status==="reservado"){const sex=norm(l.sexo||p.sexo);visual=sex==="M"||sex==="MASCULINO"||sex==="HOMEM"?"resM":sex==="F"||sex==="FEMININO"||sex==="MULHER"?"resF":"reservado";}
   if(status==="ocupado"){if(id)activeIds.add(id);const stay=admit!==null&&admit<=now?(now-admit)/86400000:null;const q={id,episode,admit,sector:s.nome,bed:String(l.n),name:String(l.paciente||p.nome||"Não informado"),stay,forecast,originalForecast:instant(p.previsaoAlta),plan:plan||null};patients.push(q);if(forecast!==null)visual="alta";if(stay!==null&&stay>=limits.stay)pending.push({kind:"Internação prolongada",sector:s.nome,bed:String(l.n),name:q.name,start:admit,limit:limits.stay*24});}
   if(status==="higienizacao"){const ev=latest.get(bedKey(s.nome,l.n));const since=ev&&norm(ev.m.acao)==="AGUARDANDO HIGIENIZACAO"?ev.t:null;pending.push({kind:"Aguardando higienização",sector:s.nome,bed:String(l.n),name:"",start:since,limit:limits.clean});visual="aguarda";}
   beds.push({sector:s.nome,bed:String(l.n),visual,name:l.paciente||""});
  }sectors.push(x);cap+=x.cap;occ+=x.occ;free+=x.free;res+=x.res;blocked+=x.blocked;clean+=x.clean;unknown+=x.unknown;if(norm(s.tipo)==="UTI"||norm(s.nome).startsWith("UTI"))utiFree+=x.free;
 }
 const duplicate=new Set();const counts=new Map();for(const p of patients){if(p.episode){counts.set(p.episode,(counts.get(p.episode)||0)+1);if(counts.get(p.episode)>1)duplicate.add(p.episode);}}
 for(const p of patients)if(duplicate.has(p.episode))p.episode=null;
 const transfers=Array.isArray(data.transferenciasAtivas)?data.transferenciasAtivas:null;
 if(transfers)for(const t of transfers){const loc=patients.find(p=>p.id&&p.id===String(t.atendimento||""));pending.push({kind:"Transferência pendente",sector:loc?.sector||"Não localizado",bed:loc?.bed||"—",name:String(t.paciente||loc?.name||""),start:instant(t.dataIso),limit:limits.transfer});}
 let cardioCount=null;if(Array.isArray(cardio)){const act=cardio.filter(c=>["ENVIADA","EM AVALIACAO","PENDENTE"].includes(norm(c.status)));cardioCount=act.length;for(const c of act)pending.push({kind:String(c.tipoAvaliacao||"Cardiologia"),sector:String(c.setor||"—"),bed:String(c.leito||"—"),name:String(c.paciente||""),start:instant(c.criadoEm),limit:limits.cardio});}
 pending.forEach(x=>{x.hours=x.start!==null&&x.start<=now?(now-x.start)/3600000:null;x.late=x.hours!==null&&x.hours>=x.limit;});
 pending.sort((a,b)=>(b.late?1:0)-(a.late?1:0)||((b.hours??-1)/(b.limit||1))-((a.hours??-1)/(a.limit||1)));
 const validStays=patients.filter(p=>p.stay!==null);const next24=patients.filter(p=>p.forecast!==null&&p.forecast>=now&&p.forecast<=now+86400000),lateForecast=patients.filter(p=>p.forecast!==null&&p.forecast<now);
 return {cap,occ,free,res,blocked,clean,unknown,utiFree,virtual,sectors,patients,beds,pending,cardioCount,transferCount:transfers?.length??null,next24,lateForecast,stayAvg:validStays.length?validStays.reduce((a,p)=>a+p.stay,0)/validStays.length:null,stayN:validStays.length,rate:cap&&!unknown?occ/cap*100:null,duplicates:duplicate.size};
}
function monthly(ms,cardio,census,from,to,sectors){
 const start=instant(from+"T00:00:00"),end=instant(to+"T00:00:00")+86400000;const inPeriod=t=>t!==null&&t>=start&&t<end;const names=sectors.map(s=>s.name);const belongs=m=>names.some(n=>String(m.setor||"").startsWith(n+" (Leito ")||m.setor===n);const events=dedup(ms||[]).filter(m=>m.contabilizarIndicadores!==false&&inPeriod(eventTime(m))&&belongs(m));
 const exits=events.filter(m=>{const a=norm(m.acao),t=norm(m.tipoIndicador);if(/INTERNA|RESERVA|ADMINISTRATIVA|CIRURGIA SUSPENSA/.test(a)||/ADMINISTRATIVA|CIRURGIA SUSPENSA/.test(t))return false;return /^(ALTA\b|OBITO\b|EVASAO\b|TRANSFERENCIA EXTERNA\b)/.test(a);});
 const unique=new Map();for(const m of exits){const k=JSON.stringify([m.atendimento,eventTime(m),norm(m.acao)]);if(m.atendimento&&m.atendimento!=="-")unique.set(k,m);}const out=[...unique.values()];
 const stays=out.map(m=>{const a=instant(m.dataAdmissaoObj),b=eventTime(m);return a!==null&&b!==null&&b>=a?(b-a)/86400000:null;}).filter(x=>x!==null);
 const psychiatric=out.filter(m=>/MENTAL|PSIQUIATR/.test(norm(m.setor)+" "+norm(m.perfil)));const evasions=psychiatric.filter(m=>/EVASAO/.test(norm(m.acao)+" "+norm(m.tipoIndicador))).length;
 let pd=0,ld=0,covered=0,closed=0;const days=Math.round((end-start)/86400000);for(const c of census||[]){if(!Array.isArray(c?.setores)||!c.setores.length)continue;const valid=c.setores.filter(x=>effective({nome:x.setor}));if(!valid.length||valid.some(x=>!Number.isSafeInteger(x.ocupados)||!Number.isSafeInteger(x.operacionais)||x.ocupados<0||x.operacionais<x.ocupados))continue;pd+=valid.reduce((a,x)=>a+x.ocupados,0);ld+=valid.reduce((a,x)=>a+x.operacionais,0);covered++;if(c.fechado===true)closed++;}
 const complete=covered===days&&closed===days&&ld>0;const responses=[];if(Array.isArray(cardio))for(const c of cardio){if(norm(c.status)!=="FINALIZADA")continue;const a=instant(c.criadoEm),b=instant((Array.isArray(c.historico)?c.historico:[]).find(x=>norm(x.para)==="FINALIZADA")?.em);if(a!==null&&b!==null&&b>=a&&inPeriod(b))responses.push((b-a)/3600000);}
 const cycles=[];const by=new Map();for(const m of dedup(ms||[]).filter(belongs).sort((a,b)=>(eventTime(a)??0)-(eventTime(b)??0))){const t=eventTime(m),a=norm(m.acao);if(t===null)continue;if(a==="AGUARDANDO HIGIENIZACAO"){if(!by.has(m.setor))by.set(m.setor,t);}else if(a==="LIBERACAO DE LEITO"){const begin=by.get(m.setor);if(begin!==undefined&&t>=begin&&inPeriod(t))cycles.push((t-begin)/3600000);by.delete(m.setor);}else by.delete(m.setor);}
 const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 return {days,covered,closed,pd,ld,complete,occupancy:ld?pd/ld*100:null,exits:out.length,admissions:events.filter(m=>norm(m.acao)==="ADMISSAO").length,stay:avg(stays),stayN:stays.length,psychOut:psychiatric.length,evasions,evasionRate:psychiatric.length?evasions/psychiatric.length*100:null,turnover:complete&&ld?out.length/(ld/days):null,interval:complete&&out.length?(ld-pd)/out.length:null,cleanHours:avg(cycles),cleanN:cycles.length,cardioHours:avg(responses),cardioN:responses.length};
}
export {norm,instant,effective,eventTime,dedup,calculate,monthly};
