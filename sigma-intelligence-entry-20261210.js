/* Entrada complementar: não altera abas, índices, dados ou regras do SIGMA. */
(()=>{"use strict";
const frame=document.getElementById("appFrame");if(!frame)return;
let timer=null;
function sync(){try{const w=frame.contentWindow,d=frame.contentDocument,host=d?.querySelector("#painel .page-header");if(!w||!host)return;let link=d.getElementById("hsj-intelligence-entry");if(!link){link=d.createElement("a");link.id="hsj-intelligence-entry";link.className="btn";link.textContent="🦊 SIGMA Intelligence ↗";link.href="./sigma-intelligence.html";link.target="_blank";link.rel="noopener noreferrer";link.style.cssText="background:#087c82;color:white;text-decoration:none;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border-radius:8px;padding:10px 14px;font-weight:700";host.appendChild(link);}const ok=w.hsjAuthReady===true&&!d.body?.classList.contains("tv-mode");link.hidden=!ok;link.style.display=ok?"inline-flex":"none";}catch{}}
frame.addEventListener("load",sync);sync();timer=setInterval(sync,1500);window.addEventListener("pagehide",()=>clearInterval(timer),{once:true});
})();