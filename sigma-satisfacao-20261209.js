/* SIGMA | Pesquisa de satisfação — integração isolada com o painel institucional existente. */
(()=>{
'use strict';
const frame=document.getElementById('appFrame');
if(!frame)return;
const URL='https://hospital-sao-jose-satisfacao.vercel.app/#admin';
function install(){
 let w,d;try{w=frame.contentWindow;d=frame.contentDocument}catch{return false}
 const nav=d?.querySelector('nav.subnav'),main=d?.querySelector('.main-container');
 if(!w||!nav||!main||typeof w.switchTab!=='function')return false;
 if(d.getElementById('hsj-satisfacao'))return true;
 const allowed=()=>w.hsjAuthReady===true&&w.usuarioAtual?.perfil==='Administrador';
 const tab=d.createElement('section');tab.id='hsj-satisfacao';tab.className='tab-content';
 tab.innerHTML='<div class="hsj-sat-header"><div><div class="hsj-sat-eyebrow">EXPERIÊNCIA DO PACIENTE</div><h2>Pesquisa de Satisfação</h2><p>Painel gerencial da enfermaria · alta hospitalar</p></div><div class="hsj-sat-actions"><button type="button" class="btn" id="hsj-sat-reload">↻ Recarregar painel</button><a class="btn" href="'+URL+'" target="_blank" rel="noopener noreferrer" id="hsj-sat-open">Abrir em nova aba ↗</a></div></div><div class="hsj-sat-notice">Acesso gerencial com autenticação própria. Os dados continuam no sistema original de satisfação.</div><div class="hsj-sat-frame-wrap" id="hsj-sat-host"></div><p class="hsj-sat-help">Se o navegador impedir a incorporação ou o login, utilize “Abrir em nova aba”.</p>';
 main.appendChild(tab);
 const item=d.createElement('div');item.id='nav-hsj-satisfacao';item.className='nav-item';item.setAttribute('role','button');item.tabIndex=0;
 item.innerHTML='<span class="hsj-sigma-nav-icon" aria-hidden="true">☆</span> Pesquisa de Satisfação';
 const admin=d.getElementById('nav-admin');if(admin&&admin.parentNode===nav)nav.insertBefore(item,admin);else nav.appendChild(item);
 const style=d.createElement('style');
 style.textContent='#hsj-satisfacao{width:100%;min-width:0;max-width:100%}#hsj-satisfacao .hsj-sat-header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 14px}#hsj-satisfacao .hsj-sat-header h2{margin:4px 0;color:#123b64;font-size:24px}#hsj-satisfacao .hsj-sat-header p,#hsj-satisfacao .hsj-sat-help{font-size:12px;color:#526b81;margin:6px 0}#hsj-satisfacao .hsj-sat-eyebrow{font-size:10px;color:#087f91;font-weight:800;letter-spacing:.12em}#hsj-satisfacao .hsj-sat-actions{display:flex;gap:8px;flex-wrap:wrap}#hsj-satisfacao .hsj-sat-actions a{text-decoration:none}#hsj-satisfacao .hsj-sat-notice{padding:10px 12px;background:#edf6fb;border:1px solid #d4e6f1;border-radius:8px;color:#34546d;font-size:12px;margin-bottom:12px}#hsj-satisfacao .hsj-sat-frame-wrap{width:100%;min-width:0;border:1px solid #d5e4ed;border-radius:12px;background:white;overflow:hidden}#hsj-satisfacao iframe{display:block;border:0;width:100%;height:max(530px,calc(100dvh - 265px));background:#f5f7fb}#nav-hsj-satisfacao[hidden]{display:none!important}@media(max-width:700px){#hsj-satisfacao iframe{height:max(500px,calc(100dvh - 280px))}}';
 d.head.appendChild(style);
 const host=d.getElementById('hsj-sat-host');let embedded=null;
 function unload(){if(embedded){embedded.remove();embedded=null}}
 function load(){if(!allowed()||!tab.classList.contains('active'))return;if(embedded)return;embedded=d.createElement('iframe');embedded.title='Painel gerencial de satisfação do Hospital São José';embedded.referrerPolicy='no-referrer';embedded.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads');embedded.src=URL;host.appendChild(embedded)}
 function permissions(){const ok=allowed();item.hidden=!ok;if(!ok){unload();if(tab.classList.contains('active')){const home=[...nav.querySelectorAll('.nav-item')].find(n=>(n.getAttribute('onclick')||'').includes("'painel'"));w.switchTab('painel',home)}}else if(tab.classList.contains('active'))load()}
 item.addEventListener('click',()=>{if(!allowed())return;w.switchTab(tab.id,item);load()});
 item.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();item.click()}});
 d.getElementById('hsj-sat-reload').onclick=()=>{if(!allowed())return;unload();load()};
 d.getElementById('hsj-sat-open').addEventListener('click',e=>{if(!allowed())e.preventDefault()});
 const previous=w.switchTab;w.switchTab=function(id,element){if(id===tab.id&&!allowed())return;const result=previous.apply(this,arguments);if(id===tab.id)load();return result};
 const oldPerm=w.aplicarPermissoesInterface;if(typeof oldPerm==='function')w.aplicarPermissoesInterface=function(){const result=oldPerm.apply(this,arguments);permissions();return result};
 permissions();
 w.setInterval(permissions,1000);
 return true;
}
frame.addEventListener('load',()=>setTimeout(install,300));
let tries=0;const timer=setInterval(()=>{if(install()||++tries>120)clearInterval(timer)},250);
})();
