/* SIGMA — observações administrativas dos leitos bloqueados. */
(function(){
  'use strict';
  const frame=document.getElementById('appFrame');
  if(!frame)return;
  let ctx=null, busy=false;
  const value=b=>String(b?.observacoesBloqueio??'');
  const version=b=>String(b?.observacoesBloqueioAtualizadasEm??'');
  const key=t=>JSON.stringify([t.setor,t.leito]);
  function auth(w){
    return w.hsjAuthReady===true&&w.hsjSnapshotServidorConfirmado===true&&
      w.multiusuarioStatus==='sincronizado'&&w.navigator.onLine&&
      ['Administrador','Operador'].includes(w.usuarioAtual?.perfil);
  }
  function target(x){
    const {w,d,wrap}=x;
    if(wrap.style.display!=='flex')return null;
    const setor=d.getElementById('mov-setor')?.value;
    const leito=d.getElementById('mov-leito')?.value;
    const s=(w.setoresData||[]).find(s=>s.nome===setor);
    const b=s?.leitos?.find(b=>String(b.n)===String(leito));
    if(!b||b.status!=='bloqueado')return null;
    if(d.getElementById('hsj-bed-title')?.textContent.trim()!=='Gerenciar leito '+String(b.n)||
       !d.getElementById('hsj-bed-desc')?.textContent.trim().startsWith(s.nome+' · '))return null;
    return {setor:s.nome,leito:String(b.n),obs:value(b),version:version(b)};
  }
  function record(w,obj){return w.JSON.parse(JSON.stringify(obj));}
  async function save(w,t,next){
    if(!auth(w))throw Error('Sem conexão confirmada ou permissão para editar.');
    const actor=String(w.usuarioAtual?.nome||'').trim();
    if(!actor)throw Error('Identifique o responsável no perfil.');
    if(typeof next!=='string'||next.length>1000)throw Error('Observação inválida (limite: 1000 caracteres).');
    const m=w.firebaseModules,ref=m.doc(w.db,'hospital','dados');
    const audit=m.doc(w.db,'hospital','auditoria_observacao_bloqueio_'+m.doc(m.collection(w.db,'hospital')).id);
    const when=new Date().toISOString();
    return m.runTransaction(w.db,async tx=>{
      const snap=await tx.get(ref);
      if(!snap.exists())throw Error('Banco central indisponível.');
      if(!auth(w))throw Error('Sessão ou conexão alterada. Atualize o painel.');
      const state=snap.data();
      const sectors=record(w,state.setoresData);
      const sector=sectors?.find(s=>s.nome===t.setor);
      const bed=sector?.leitos?.find(b=>String(b.n)===t.leito);
      if(!bed||bed.status!=='bloqueado')throw Error('O leito não está mais bloqueado. Atualize o painel.');
      if(value(bed)!==t.obs||version(bed)!==t.version)throw Error('Observação atualizada em outro computador. Reabra o leito para conferir.');
      if(next===value(bed))return {ok:true,obs:next,version:version(bed)};
      const previous=Number(state._meta?.revision||0);
      if(!Number.isSafeInteger(previous)||previous<0)throw Error('Revisão do banco inválida.');
      bed.observacoesBloqueio=next;
      bed.observacoesBloqueioAtualizadasEm=when;
      bed.observacoesBloqueioAtualizadasPor=actor;
      const meta={...(state._meta||{}),revision:previous+1,previousRevision:previous,updatedAt:when,
        editor:actor,safeguards:'observacao-bloqueio-atomica'};
      // Apenas o leito e a revisão são atualizados, sem eventos de movimentação ou indicadores.
      tx.update(ref,record(w,{setoresData:sectors,_meta:meta}));
      tx.set(audit,record(w,{tipo:'observacao_bloqueio_leito',criadoEm:when,setor:t.setor,leito:t.leito,
        anterior:t.obs,observacao:next,usuario:actor,revisao:previous+1}));
      return {ok:true,obs:next,version:when};
    });
  }
  function element(d,tag,txt){const e=d.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;}
  function install(w,d,wrap,form){
    const original=d.getElementById('mov-observacoes')?.closest('.form-group');
    if(!original)return null;
    const style=element(d,'style');
    style.textContent='#box-form-mov.sigma-block-note-active #hsj-save-patient-drawer{display:none!important}#box-form-mov.sigma-block-note-active .sigma-original-patient-note{display:none!important}#sigma-block-note[hidden]{display:none!important}';
    d.head.append(style);original.classList.add('sigma-original-patient-note');
    const area=element(d,'section');area.id='sigma-block-note';area.hidden=true;
    area.style.cssText='margin:0 0 14px;padding:14px;border:1px solid #cbd5e1;border-radius:9px;background:#f8fafc';
    const label=element(d,'label','Observações do leito bloqueado');label.htmlFor='sigma-block-note-text';
    label.style.cssText='display:block;font-weight:700;color:#334155;margin-bottom:7px';
    const input=element(d,'textarea');input.id='sigma-block-note-text';input.rows=4;input.maxLength=1000;
    input.placeholder='Motivo do bloqueio, manutenção, pendências ou atualizações...';
    input.style.cssText='width:100%;box-sizing:border-box;padding:9px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;resize:vertical';
    const btn=element(d,'button','Salvar observações do bloqueio');btn.type='button';btn.className='btn btn-success';
    btn.style.cssText='background:#0f766e;color:#fff;margin-top:10px;font-weight:700;padding:10px 14px';
    const reload=element(d,'button','Recarregar observação');reload.type='button';reload.hidden=true;
    reload.style.cssText='margin:10px 0 0 8px;background:none;border:0;text-decoration:underline;color:#0f4677;cursor:pointer';
    const status=element(d,'div');status.setAttribute('role','status');status.style.cssText='font-size:12px;color:#475569;margin-top:8px';
    area.append(label,input,btn,reload,status);original.before(area);
    const x={w,d,wrap,form,area,input,btn,reload,status,active:null,pending:null,conflict:false};
    input.addEventListener('input',()=>refresh(x));
    reload.onclick=()=>{
      if(busy)return;
      if(x.active&&input.value!==x.active.obs&&!w.confirm('Descartar a edição local e carregar a observação mais recente?'))return;
      x.active=null;x.pending=null;refresh(x);
    };
    btn.onclick=async()=>{
      const t=target(x),current=x.active;
      if(busy||!t||!current||key(t)!==key(current)||x.conflict||!auth(w))return;
      const next=input.value.trim();
      busy=true;refresh(x);
      try{
        const res=await save(w,current,next);
        if(!res?.ok)throw Error('Gravação não confirmada.');
        if(ctx===x&&x.active&&key(x.active)===key(current)){
          x.pending={before:current,after:{...current,obs:res.obs,version:res.version}};
          x.active=x.pending.after;input.value=res.obs;
          status.textContent='Observação salva no banco compartilhado. O leito permanece bloqueado.';
        }
        w.alert('Observação do leito '+current.leito+' salva. O status do leito não foi alterado.');
      }catch(e){w.alert('Não foi possível confirmar a observação: '+(e?.message||e));}
      finally{busy=false;refresh(x);}
    };
    d.addEventListener('sigma:drawer-open',()=>{if(!busy){x.active=null;x.pending=null;refresh(x);}});
    const observer=new MutationObserver(()=>{if(wrap.style.display!=='flex'){x.active=null;x.pending=null;}refresh(x);});
    observer.observe(wrap,{attributes:true,attributeFilter:['style']});x.observer=observer;
    return x;
  }
  function refresh(x){
    if(ctx!==x)return;
    const t=target(x),show=!!t;
    x.form.classList.toggle('sigma-block-note-active',show);
    if(x.area.hidden===show)x.area.hidden=!show;
    if(!show){x.active=null;x.pending=null;return;}
    if(!x.active||key(x.active)!==key(t)){
      x.active=t;x.pending=null;x.input.value=t.obs;
    }
    // A confirmação da transação pode chegar antes do listener do painel.
    // Não substituir o texto recém-salvo por um snapshot anterior.
    if(x.pending){
      if(t.version===x.pending.after.version&&t.obs===x.pending.after.obs)x.pending=null;
      else if(t.version!==x.pending.before.version||t.obs!==x.pending.before.obs)x.pending=null;
    }
    const remoteDiff=!x.pending&&(t.version!==x.active.version||t.obs!==x.active.obs);
    if(remoteDiff&&!busy&&x.input.value===x.active.obs){x.active=t;x.input.value=t.obs;}
    x.conflict=!x.pending&&(t.version!==x.active.version||t.obs!==x.active.obs);
    x.reload.hidden=!x.conflict;
    const online=auth(x.w);
    x.input.disabled=busy||!online;
    x.btn.disabled=busy||!online||!!x.pending||x.conflict||x.input.value.trim()===x.active.obs;
    x.btn.textContent=busy?'Salvando...':'Salvar observações do bloqueio';
    const message=busy?'Gravando no banco central...':!online?'Aguarde a conexão e a autorização para editar.':
      x.conflict?'Alterado em outro computador. Recarregue a observação antes de salvar.':
      x.pending?'Observação salva; aguardando sincronização do painel.':
      'Somente a observação será atualizada. O leito continuará bloqueado.';
    if(x.status.textContent!==message)x.status.textContent=message;
  }
  function tick(){
    try{
      const w=frame.contentWindow,d=frame.contentDocument;
      const wrap=d?.getElementById('hsj-drawer-wrap'),form=d?.getElementById('box-form-mov');
      if(!w||!d||!wrap||!form)return;
      if(!ctx||ctx.d!==d||ctx.form!==form){ctx?.observer?.disconnect();ctx=install(w,d,wrap,form);}
      if(ctx)refresh(ctx);
    }catch(e){console.warn('SIGMA: editor de observação do bloqueio indisponível.',e);}
  }
  frame.addEventListener('load',tick);
  const timer=setInterval(tick,500);
  window.addEventListener('pagehide',()=>{clearInterval(timer);ctx?.observer?.disconnect();},{once:true});
  tick();
})();
