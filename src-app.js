if(window.NodeList&&!NodeList.prototype.forEach)NodeList.prototype.forEach=Array.prototype.forEach;
if(!Object.values)Object.values=function(o){return Object.keys(o).map(function(k){return o[k]})};
if(!Object.entries)Object.entries=function(o){return Object.keys(o).map(function(k){return [k,o[k]]})};
function xhr(method,url,headers,body){return new Promise(function(res,rej){var r=new XMLHttpRequest();r.open(method,url,true);for(var k in headers)r.setRequestHeader(k,headers[k]);
 r.onload=function(){res({ok:r.status>=200&&r.status<300,status:r.status,json:function(){return Promise.resolve(JSON.parse(r.responseText||"{}"))}})};r.onerror=function(){rej("Netz")};r.send(body||null)})}
{
const KATS=["Bier","Wein","Kurze","Ohne","Essen","Sonstiges"];
const DEF=[["Hofmann Export",300,"Bier",87],["Hofmann Pils",300,"Bier",94],["Alkoholfrei 0,5",300,"Bier",107],["Wein weiß",500,"Wein",140],["Wein rot",500,"Wein",131],["Wein spezial",600,"Wein",250],["Weinschorle",400,"Wein",160],["Sekt auf Eis",500,"Wein",186],["Helmut Roter Wermut",500,"Kurze",200],["Berta Grappa Monpra",300,"Kurze",103],["Freimeister Wodka",300,"Kurze",72],["Limonade",250,"Ohne",95],["Weißer Tee",200,"Ohne",30],["Tee Aufguss",150,"Ohne",0],["Espresso",100,"Ohne",15],["Espresso doppelt",200,"Ohne",30],["Wasser",100,"Ohne",19],["Suppe",400,"Essen",0],["Suppe Nachschlag",200,"Essen",0],["Erdnüsse",150,"Essen",0]].map(([n,p,k,ek])=>({n,p,k,ek}));
const $=id=>document.getElementById(id);
const eur=c=>(c/100).toFixed(2).replace(".",",");
const cents=s=>{const v=parseFloat(String(s||"").replace(",","."));return isFinite(v)?Math.round(v*100):0};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>{const d=new Date();d.setHours(d.getHours()-6);return d.toISOString().slice(0,10)};
const dfmt=s=>s.split("-").reverse().join(".");
let karte=DEF, buch=[], abende={}, bon=[], db=null, armed=null, edRows=[];
$("tag").value=today();

/* Speicher: claude-db, sonst lokal auf diesem Gerät */
const idb=(()=>{let p;const open=()=>p||(p=new Promise((r,j)=>{const q=indexedDB.open("bb",1);q.onupgradeneeded=()=>q.result.createObjectStore("kv");q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)}));
 return{set:(k,v)=>open().then(d=>new Promise(r=>{const t=d.transaction("kv","readwrite");t.objectStore("kv").put(v,k);t.oncomplete=r;t.onerror=r})).catch(()=>{}),
  get:k=>open().then(d=>new Promise(r=>{const q=d.transaction("kv").objectStore("kv").get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r(undefined)})).catch(()=>undefined)}})();
const local={get(k,d){try{return JSON.parse(localStorage.getItem("bb_"+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem("bb_"+k,JSON.stringify(v))}catch(e){}idb.set(k,v);if(k!=="sync")planSync()}};
const store={
 async addBuchung(b){if(db)return db.collection("buchungen").doc(b.id).set(b);buch.push(b);local.set("buch",buch);render()},
 async delBuchung(id){if(db)return db.doc("buchungen/"+id).delete();buch=buch.filter(b=>b.id!==id);local.set("buch",buch);render()},
 async setAbend(t,o){if(db)return db.doc("abende/"+t).set(o);abende[t]=o;local.set("abende",abende);renderAbr()},
 async setKarte(p){if(db)return db.doc("einstellungen/karte").set({produkte:p});karte=p;local.set("karte",p);render()}
};
function warn(t){$("warn").hidden=!t;$("warn").textContent=t||""}

/* Ansichten */
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{
 document.querySelectorAll("nav button").forEach(x=>x.setAttribute("aria-current",x===b));
 document.querySelectorAll(".view").forEach(v=>v.classList.toggle("on",v.id==="v-"+b.dataset.v));
 if(b.dataset.v==="karte")loadEd();if(b.dataset.v==="abr")renderAbr();});

/* Kasse */
function renderProds(){
 const cnt={};bon.forEach(x=>cnt[x.n]=(cnt[x.n]||0)+x.q);
 $("prods").innerHTML=KATS.map(k=>{const ps=karte.map((p,i)=>[p,i]).filter(([p])=>p.k===k);if(!ps.length)return"";
  return`<h3>${esc((k==="Kurze"?"Spirituosen":k).toUpperCase())}</h3><div class="grid">${ps.map(([p,i])=>`<button class="prod" data-i="${i}"><b>${esc(p.n)}</b><span>${eur(p.p)}</span>${cnt[p.n]?`<i>${cnt[p.n]}</i>`:""}</button>`).join("")}</div>`}).join("");
}
$("prods").onclick=e=>{const b=e.target.closest(".prod");if(!b)return;const p=karte[+b.dataset.i];addBon(p.n,p.p)};
let rueck=false;
$("rueck").onclick=()=>{rueck=!rueck;bon=[];$("rueck").setAttribute("aria-pressed",rueck);document.querySelector(".bon").classList.toggle("rueck",rueck);renderBon()};
function addBon(n,p){if(rueck)p=-Math.abs(p);const x=bon.find(x=>x.n===n&&x.p===p);x?x.q++:bon.push({n,p,q:1});renderBon()}
function renderBon(){
 $("bon").innerHTML=bon.length?bon.map((x,i)=>`<li><span>${x.q}× ${esc(x.n)}</span><span>${eur(x.p*x.q)}</span><button data-i="${i}" aria-label="eins weniger">−</button></li>`).join(""):`<li class="empty">Getränke antippen …</li>`;
 $("sum").textContent=eur(bon.reduce((s,x)=>s+x.p*x.q,0));if(rueck&&!bon.length)$("bon").innerHTML=`<li class="empty">Rückbuchung: Getränke antippen, dann Bar, PayPal oder Privatentnahme. Der Betrag wird abgezogen.</li>`;renderProds();
}
$("bon").onclick=e=>{const b=e.target.closest("button");if(!b)return;const x=bon[+b.dataset.i];if(--x.q<=0)bon.splice(+b.dataset.i,1);renderBon()};
$("clear").onclick=()=>{bon=[];renderBon()};
const frei=n=>{const c=cents($("frei").value);if(c>0){addBon(n,c);$("frei").value=""}};
$("freiAdd").onclick=()=>frei("Spende");$("freiTip").onclick=()=>frei("Trinkgeld");
document.querySelector(".tip").onclick=e=>{const b=e.target.closest("[data-t]");if(b)addBon("Trinkgeld",+b.dataset.t)};
const tipOf=m=>m.reduce((s,b)=>s+b.items.filter(i=>i.n==="Trinkgeld").reduce((a,i)=>a+i.p*i.q,0),0);
async function pay(z){
 if(!bon.length)return;const sum=bon.reduce((s,x)=>s+x.p*x.q,0);
 const b={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),abend:$("tag").value||today(),ts:new Date().toISOString(),zahl:z,summe:sum,items:bon.map(x=>({n:x.n,p:x.p,q:x.q}))};
 const keep=bon;bon=[];if(rueck){rueck=false;$("rueck").setAttribute("aria-pressed",false);document.querySelector(".bon").classList.remove("rueck")}renderBon();
 try{await store.addBuchung(b)}catch(e){bon=keep;renderBon();warn("Buchung nicht gespeichert ("+(e&&e.code||"Fehler")+"). Bitte nochmal tippen.")}
}
$("payBar").onclick=()=>pay("bar");$("payPriv").onclick=()=>pay("privat");
$("payPP").onclick=()=>{if(!bon.length)return;if(rueck){pay("paypal");return}$("qrAmt").textContent=eur(bon.reduce((s,x)=>s+x.p*x.q,0))+" €";$("qr").hidden=false};
$("qrNo").onclick=()=>{$("qr").hidden=true};$("qrOk").onclick=()=>{$("qr").hidden=true;pay("paypal")};
$("tag").onchange=render;

function render(){
 const t=$("tag").value,mine=buch.filter(b=>b.abend===t);
 const bar=mine.filter(b=>b.zahl==="bar").reduce((s,b)=>s+b.summe,0),pp=mine.filter(b=>b.zahl==="paypal").reduce((s,b)=>s+b.summe,0);
 $("umsatz").textContent=eur(bar+pp)+" €";const pv=mine.filter(b=>b.zahl==="privat").reduce((s,b)=>s+b.summe,0);
 $("umsatzSub").textContent=`bar ${eur(bar)} · paypal ${eur(pp)} · davon Trinkgeld ${eur(tipOf(mine.filter(b=>b.zahl!=="privat")))} · privat ${eur(pv)} · ${mine.length} Bons`;
 const last=mine.slice().sort((a,b)=>b.ts<a.ts?-1:1);
 $("last").innerHTML=last.length?"<b>Bons dieses Abends</b>"+last.map(b=>`<div><span>${esc(b.ts.slice(11,16))}</span><span>${esc(b.items.map(i=>i.q+"× "+i.n).join(", "))}</span><span>${eur(b.summe)} ${b.zahl==="bar"?"bar":b.zahl==="privat"?"privat":"PP"}</span><button class="mini${armed===b.id?" armed":""}" data-id="${esc(b.id)}">${armed===b.id?"wirklich?":"Storno"}</button></div>`).join(""):"";
 renderBon();renderAbr();try{syncStatus()}catch(e){}
}
$("last").onclick=async e=>{const b=e.target.closest("button");if(!b)return;const id=b.dataset.id;
 if(armed!==id){armed=id;render();setTimeout(()=>{if(armed===id){armed=null;render()}},4000);return}
 armed=null;try{await store.delBuchung(id)}catch(e){warn("Storno fehlgeschlagen, bitte nochmal.")}};

/* Abrechnung */
function stats(t){const m=buch.filter(b=>b.abend===t);const s=z=>m.filter(b=>b.zahl===z).reduce((a,b)=>a+b.summe,0);const a=abende[t]||{};
 const bar=s("bar"),pp=s("paypal"),ek=a.einkauf||0;const so=(Array.isArray(a.sonstiges)?a.sonstiges:[]).reduce((x,y)=>x+(typeof y.betrag==="number"?y.betrag:0),0);const ALIAS={"Wermut":"Helmut Roter Wermut","Grappa":"Berta Grappa Monpra","Wodka":"Freimeister Wodka"};const ekOf=n=>{n=ALIAS[n]||n;const k=karte.find(x=>x.n===n)||DEF.find(x=>x.n===n);return k&&typeof k.ek==="number"?k.ek:0};const we=m.reduce((x,b)=>x+b.items.reduce((y,i)=>y+(i.p<0?-1:1)*i.q*ekOf(i.n),0),0);const vb=a.verbrauch||0;const fee=a.gebuehrenErfasst?0:m.filter(b=>b.zahl==="paypal"&&b.summe>0).reduce((x,b)=>x+Math.round(b.summe*0.009),0);return{m,bar,pp,pv:s("privat"),ek,so,we,vb,fee,anf:a.anfang||0,gew:bar+pp+so-fee-ek,spende:bar+pp+so-fee-we-vb}}
function renderAbr(){try{$("mail").href=mailHref()}catch(e){}
 const tage=[...new Set([...buch.map(b=>b.abend),...Object.keys(abende),$("tag").value])].sort().reverse();
 const sel=$("abSel"),cur=sel.value||$("tag").value;
 sel.innerHTML=tage.map(t=>`<option value="${esc(t)}"${t===cur?" selected":""}>${esc(dfmt(t))}</option>`).join("");
 const t=sel.value,st=stats(t),a=abende[t]||{};
 if(document.activeElement!==$("anfang"))$("anfang").value=a.anfang?eur(a.anfang):"";
 if(document.activeElement!==$("einkauf"))$("einkauf").value=a.einkauf?eur(a.einkauf):"";
 if(document.activeElement!==$("verbrauch"))$("verbrauch").value=a.verbrauch?eur(a.verbrauch):"";
 if(document.activeElement!==$("notiz"))$("notiz").value=a.notiz||"";
 $("res").innerHTML=[["Umsatz",st.bar+st.pp],["davon bar",st.bar],["davon PayPal",st.pp],["davon Trinkgeld",tipOf(st.m.filter(b=>b.zahl!=="privat"))],["Privatentnahme (zum Verkaufspreis)",st.pv],["Soll in der Kasse",st.anf+st.bar],["Sonstige Einnahmen",st.so],["PayPal-Gebühren (0,9 % je Zahlung)",-st.fee],["Wareneinsatz (verkaufte Menge)",st.we],["Verbrauch (Eis, Nüsse, Suppe …)",st.vb],["Einkauf gesamt",st.ek],["Kassenergebnis inkl. Vorrat",st.gew]].map(([l,v])=>`<div>${l}<b>${eur(v)}</b></div>`).join("")+`<div class="hl">Ergebnis inkl. Trinkgeld (vor Aufteilung)<b>${eur(st.spende)}</b></div>`;
 const sl=Array.isArray(a.sonstiges)?a.sonstiges:[];$("sonst").innerHTML=sl.length?"<b>Sonstige Einnahmen</b>"+sl.map(x=>`<div class=\"r2\"><span>${esc(x.text||"")}</span><span>${eur(x.betrag||0)}</span></div>`).join(""):"";
 const agg={};st.m.forEach(b=>b.items.forEach(i=>{const k=i.n;agg[k]=agg[k]||{q:0,s:0};agg[k].q+=i.q;agg[k].s+=i.p*i.q}));
 const rows=Object.entries(agg).sort((x,y)=>y[1].s-x[1].s);
 $("sold").innerHTML=rows.length?rows.map(([n,v])=>`<tr><td>${esc(n)}</td><td class="n">${v.q}</td><td class="n">${eur(v.s)}</td></tr>`).join(""):`<tr><td colspan="3">Noch nichts verkauft.</td></tr>`;
 let T={bar:0,pp:0,ek:0,gew:0};
 $("alle").innerHTML=tage.filter(x=>buch.some(b=>b.abend===x)||abende[x]).map(x=>{const s=stats(x);T.bar+=s.bar;T.pp+=s.pp;T.ek+=s.ek;T.gew+=s.spende;
  return`<tr><td>${esc(dfmt(x))}</td><td class="n">${eur(s.bar)}</td><td class="n">${eur(s.pp)}</td><td class="n">${eur(s.ek)}</td><td class="n">${eur(s.spende)}</td></tr>`}).join("");
 $("alleSum").innerHTML=`<tr><td>Summe</td><td class="n">${eur(T.bar)}</td><td class="n">${eur(T.pp)}</td><td class="n">${eur(T.ek)}</td><td class="n">${eur(T.gew)}</td></tr>`;
}
$("abSel").onchange=renderAbr;
let saveT;function saveAbend(){clearTimeout(saveT);saveT=setTimeout(async()=>{const t=$("abSel").value;
 const o={...(abende[t]||{}),datum:t,anfang:cents($("anfang").value),einkauf:cents($("einkauf").value),verbrauch:cents($("verbrauch").value),notiz:$("notiz").value.slice(0,2000)};
 const a=abende[t]||{};if(a.anfang===o.anfang&&a.einkauf===o.einkauf&&(a.verbrauch||0)===o.verbrauch&&(a.notiz||"")===o.notiz)return;
 try{await store.setAbend(t,o)}catch(e){warn("Abend nicht gespeichert.")}},700)}
["anfang","einkauf","verbrauch","notiz"].forEach(id=>{$(id).oninput=saveAbend;$(id).onblur=()=>{saveAbend();setTimeout(renderAbr,800)}});
function exportTxt(){
 const L=["Datum;Uhrzeit;Zahlart;Posten;Betrag"].concat(buch.slice().sort((a,b)=>a.ts<b.ts?-1:1).map(b=>[dfmt(b.abend),b.ts.slice(11,16),b.zahl,b.items.map(i=>i.q+"x "+i.n).join(", "),eur(b.summe)].join(";")));
 L.push("","Abend;Einkauf;Notiz",...Object.values(abende).map(a=>[dfmt(a.datum),eur(a.einkauf||0),(a.notiz||"").replace(/;/g,",")].join(";")));
 return L.join("\n")}
function mailHref(){let t;try{t=exportTxt()}catch(e){t="Fehler beim Export: "+e}return "mailto:?subject="+encodeURIComponent("Broiler-Kasse Export "+today())+"&body="+encodeURIComponent(t)}
$("mail").onclick=function(){this.href=mailHref()};
$("csv").onclick=async()=>{let txt;try{txt=exportTxt()}catch(e){$("csvMsg").textContent="Fehler beim Export: "+e;return}
 if(!navigator.clipboard&&!navigator.share){showTxt(txt);return}if(navigator.share){try{await navigator.share({title:"Broiler-Kasse Export",text:txt});$("csvMsg").textContent="Geteilt.";return}catch(e){if(e&&e.name==="AbortError")return}}try{await navigator.clipboard.writeText(txt);$("csvMsg").textContent="Kopiert. In Excel/Numbers einfügen oder mir in den Chat schicken."}catch(e){showTxt(txt)}};

/* Karte bearbeiten */
function loadEd(){edRows=karte.map(p=>({...p}));drawEd()}
function drawEd(){$("ed").innerHTML=edRows.map((p,i)=>`<div class="ed"><input data-i="${i}" data-f="n" value="${esc(p.n)}" aria-label="Name"><input data-i="${i}" data-f="p" inputmode="decimal" value="${eur(p.p)}" aria-label="Preis" title="Verkaufspreis"><input data-i="${i}" data-f="ek" inputmode="decimal" value="${eur(p.ek||0)}" aria-label="Einkauf pro Stück" title="Einkauf pro Stück"><select data-i="${i}" data-f="k">${KATS.map(k=>`<option${k===p.k?" selected":""}>${k}</option>`).join("")}</select><button class="mini" data-del="${i}" aria-label="löschen">✕</button></div>`).join("")}
$("ed").oninput=e=>{const t=e.target,i=+t.dataset.i;if(isNaN(i))return;const f=t.dataset.f;edRows[i][f]=(f==="p"||f==="ek")?cents(t.value):t.value};
$("ed").onchange=$("ed").oninput;
$("ed").onclick=e=>{const d=e.target.dataset.del;if(d!==undefined){edRows.splice(+d,1);drawEd()}};
$("edAdd").onclick=()=>{edRows.push({n:"",p:0,ek:0,k:"Sonstiges"});drawEd()};
$("edSave").onclick=async()=>{const p=edRows.filter(r=>r.n.trim()&&r.p>0).map(r=>({n:r.n.trim().slice(0,40),p:r.p,ek:r.ek||0,k:KATS.includes(r.k)?r.k:"Sonstiges"}));
 try{await store.setKarte(p);$("edMsg").textContent="Gespeichert."}catch(e){$("edMsg").textContent="Nicht gespeichert, bitte nochmal."}};

$("tokSave").onclick=()=>{const v=$("tok").value.trim();try{v?localStorage.setItem("bb_token",v):localStorage.removeItem("bb_token")}catch(e){}$("tok").value="";$("tok").placeholder=v?"gespeichert":"github_pat_…";doSync()};
$("syncNow").onclick=()=>{const el=$("syncInfo");if(!localStorage.getItem("bb_token")){warn("Erst den Schlüssel einfügen und speichern.");return}if(el)el.textContent="Sichere …";warn("Sichere …");doSync().then(()=>{const s2=local.get("sync",{});if(s2.ts&&Date.now()-s2.ts<15000)warn("Gesichert ✓ "+new Date(s2.ts).toLocaleTimeString("de-DE"))})};

/* QR-Export: Abend als QR-Codes fürs iPhone */
function qrText(t){const a=abende[t]||{};const m=buch.filter(b=>b.abend===t).sort((x,y)=>x.ts<y.ts?-1:1);
 const L=["BROILER "+t+" anf="+eur(a.anfang||0)+" ek="+eur(a.einkauf||0)+" vb="+eur(a.verbrauch||0)];
 m.forEach(b=>L.push(b.ts.slice(11,16)+";"+(b.zahl==="bar"?"b":b.zahl==="paypal"?"p":"x")+";"+b.items.map(i=>i.q+"x"+i.n+(i.p<0?"(-)":"")).join(",")+";"+eur(b.summe)));
 if(a.notiz)L.push("notiz="+a.notiz.replace(/\n/g," "));return L.join("\n")}
let qrParts=[],qrI=0;
function showQr(){const n=qrParts.length;const q=qrcode(0,"L");q.addData(qrParts[qrI],"Byte");q.make();
 $("qrExpImg").src=q.createDataURL(5,4);$("qrExpLbl").textContent="Code "+(qrI+1)+" von "+n;$("qrExp").hidden=false}
$("qrBtn").onclick=()=>{const t=$("abSel").value;const txt=qrText(t);const size=500;const n=Math.ceil(txt.length/size);qrParts=[];
 for(let i=0;i<n;i++)qrParts.push("BBO "+(i+1)+"/"+n+"\n"+txt.slice(i*size,(i+1)*size));qrI=0;showQr()};
$("qrNext").onclick=()=>{if(qrI<qrParts.length-1){qrI++;showQr()}else $("qrExp").hidden=true};
$("qrPrev").onclick=()=>{if(qrI>0){qrI--;showQr()}};
$("qrClose").onclick=()=>{$("qrExp").hidden=true};
/* Start */
render();
buch=local.get("buch",[]);abende=local.get("abende",{});karte=local.get("karte",DEF);render();
const SEED={"buch":[{"id":"seed1126_00","abend":"2026-11-26","ts":"2026-11-26T17:54:12.000Z","zahl":"bar","summe":800,"items":[{"n":"Suppe","p":300,"q":1},{"n":"Suppe Nachschlag","p":200,"q":1},{"n":"Wodka","p":300,"q":1}]},{"id":"seed1126_01","abend":"2026-11-26","ts":"2026-11-26T17:57:56.000Z","zahl":"bar","summe":-500,"items":[{"n":"Suppe","p":-300,"q":1},{"n":"Suppe Nachschlag","p":-200,"q":1}]},{"id":"seed1126_02","abend":"2026-11-26","ts":"2026-11-26T17:58:49.000Z","zahl":"bar","summe":200,"items":[{"n":"Trinkgeld","p":200,"q":1}]},{"id":"seed1126_03","abend":"2026-11-26","ts":"2026-11-26T18:21:45.000Z","zahl":"bar","summe":1100,"items":[{"n":"Weinschorle","p":500,"q":1},{"n":"Suppe","p":300,"q":1},{"n":"Alkoholfrei 0,5","p":300,"q":1}]},{"id":"seed1126_04","abend":"2026-11-26","ts":"2026-11-26T18:57:33.000Z","zahl":"bar","summe":400,"items":[{"n":"Suppe","p":300,"q":1},{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1126_05","abend":"2026-11-26","ts":"2026-11-26T19:10:10.000Z","zahl":"privat","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_06","abend":"2026-11-26","ts":"2026-11-26T19:17:22.000Z","zahl":"paypal","summe":300,"items":[{"n":"Hofmann Pils","p":300,"q":1}]},{"id":"seed1126_07","abend":"2026-11-26","ts":"2026-11-26T19:19:06.000Z","zahl":"paypal","summe":300,"items":[{"n":"Hofmann Pils","p":300,"q":1}]},{"id":"seed1126_08","abend":"2026-11-26","ts":"2026-11-26T19:19:08.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Pils","p":300,"q":1}]},{"id":"seed1126_09","abend":"2026-11-26","ts":"2026-11-26T19:19:58.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_10","abend":"2026-11-26","ts":"2026-11-26T19:24:02.000Z","zahl":"bar","summe":1400,"items":[{"n":"Wein rot","p":600,"q":1},{"n":"Wein spezial","p":800,"q":1}]},{"id":"seed1126_11","abend":"2026-11-26","ts":"2026-11-26T19:42:34.000Z","zahl":"paypal","summe":500,"items":[{"n":"Wermut","p":500,"q":1}]},{"id":"seed1126_12","abend":"2026-11-26","ts":"2026-11-26T19:44:13.000Z","zahl":"paypal","summe":300,"items":[{"n":"Weißer Tee","p":300,"q":1}]},{"id":"seed1126_13","abend":"2026-11-26","ts":"2026-11-26T19:44:19.000Z","zahl":"bar","summe":500,"items":[{"n":"Weinschorle","p":500,"q":1}]},{"id":"seed1126_14","abend":"2026-11-26","ts":"2026-11-26T19:57:03.000Z","zahl":"bar","summe":1200,"items":[{"n":"Wein weiß","p":600,"q":2}]},{"id":"seed1126_15","abend":"2026-11-26","ts":"2026-11-26T20:07:59.000Z","zahl":"paypal","summe":1200,"items":[{"n":"Hofmann Export","p":300,"q":2},{"n":"Hofmann Pils","p":300,"q":2}]},{"id":"seed1126_16","abend":"2026-11-26","ts":"2026-11-26T20:08:02.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_17","abend":"2026-11-26","ts":"2026-11-26T20:14:08.000Z","zahl":"bar","summe":500,"items":[{"n":"Wermut","p":500,"q":1}]},{"id":"seed1126_18","abend":"2026-11-26","ts":"2026-11-26T20:16:42.000Z","zahl":"paypal","summe":1200,"items":[{"n":"Wein rot","p":600,"q":2}]},{"id":"seed1126_19","abend":"2026-11-26","ts":"2026-11-26T20:18:17.000Z","zahl":"paypal","summe":900,"items":[{"n":"Wein weiß","p":600,"q":1},{"n":"Hofmann Pils","p":300,"q":1}]},{"id":"seed1126_20","abend":"2026-11-26","ts":"2026-11-26T20:18:47.000Z","zahl":"paypal","summe":300,"items":[{"n":"Alkoholfrei 0,5","p":300,"q":1}]},{"id":"seed1126_21","abend":"2026-11-26","ts":"2026-11-26T20:24:33.000Z","zahl":"paypal","summe":500,"items":[{"n":"Weinschorle","p":500,"q":1}]},{"id":"seed1126_22","abend":"2026-11-26","ts":"2026-11-26T20:28:21.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_23","abend":"2026-11-26","ts":"2026-11-26T20:29:55.000Z","zahl":"bar","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":2}]},{"id":"seed1126_24","abend":"2026-11-26","ts":"2026-11-26T20:39:47.000Z","zahl":"bar","summe":500,"items":[{"n":"Wermut","p":500,"q":1}]},{"id":"seed1126_25","abend":"2026-11-26","ts":"2026-11-26T20:51:38.000Z","zahl":"paypal","summe":1200,"items":[{"n":"Hofmann Pils","p":300,"q":3},{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_26","abend":"2026-11-26","ts":"2026-11-26T20:55:25.000Z","zahl":"paypal","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":2}]},{"id":"seed1126_27","abend":"2026-11-26","ts":"2026-11-26T21:18:44.000Z","zahl":"paypal","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":2}]},{"id":"seed1126_28","abend":"2026-11-26","ts":"2026-11-26T21:19:40.000Z","zahl":"paypal","summe":2800,"items":[{"n":"Hofmann Pils","p":300,"q":3},{"n":"Hofmann Export","p":300,"q":1},{"n":"Wein spezial","p":800,"q":2}]},{"id":"seed1126_29","abend":"2026-11-26","ts":"2026-11-26T21:19:51.000Z","zahl":"paypal","summe":200,"items":[{"n":"Trinkgeld","p":200,"q":1}]},{"id":"seed1126_30","abend":"2026-11-26","ts":"2026-11-26T21:19:56.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_31","abend":"2026-11-26","ts":"2026-11-26T21:22:01.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_32","abend":"2026-11-26","ts":"2026-11-26T22:00:33.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_33","abend":"2026-11-26","ts":"2026-11-26T22:01:37.000Z","zahl":"paypal","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":2}]},{"id":"seed1126_34","abend":"2026-11-26","ts":"2026-11-26T22:17:30.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_35","abend":"2026-11-26","ts":"2026-11-26T22:46:53.000Z","zahl":"bar","summe":900,"items":[{"n":"Wein weiß","p":600,"q":1},{"n":"Suppe","p":300,"q":1}]},{"id":"seed1126_36","abend":"2026-11-26","ts":"2026-11-26T23:11:46.000Z","zahl":"paypal","summe":900,"items":[{"n":"Hofmann Export","p":300,"q":2},{"n":"Suppe","p":300,"q":1}]},{"id":"seed1126_37","abend":"2026-11-26","ts":"2026-11-26T23:11:54.000Z","zahl":"paypal","summe":100,"items":[{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1126_38","abend":"2026-11-26","ts":"2026-11-26T23:12:26.000Z","zahl":"paypal","summe":1500,"items":[{"n":"Hofmann Export","p":300,"q":5}]},{"id":"seed1126_39","abend":"2026-11-26","ts":"2026-11-26T23:17:13.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_40","abend":"2026-11-26","ts":"2026-11-26T23:18:06.000Z","zahl":"bar","summe":500,"items":[{"n":"Weinschorle","p":500,"q":1}]},{"id":"seed1126_41","abend":"2026-11-26","ts":"2026-11-26T23:37:48.000Z","zahl":"paypal","summe":3100,"items":[{"n":"Weinschorle","p":500,"q":3},{"n":"Wein spezial","p":800,"q":2}]},{"id":"seed1126_42","abend":"2026-11-26","ts":"2026-11-26T23:50:54.000Z","zahl":"paypal","summe":1500,"items":[{"n":"Hofmann Export","p":300,"q":4},{"n":"Suppe","p":300,"q":1}]},{"id":"seed1126_43","abend":"2026-11-26","ts":"2026-11-27T00:56:53.000Z","zahl":"paypal","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1126_44","abend":"2026-11-26","ts":"2026-11-27T01:04:09.000Z","zahl":"paypal","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":2}]}],"abende":{"2026-11-26":{"datum":"2026-11-26","anfang":11500,"einkauf":41512,"verbrauch":3544,"sonstiges":[{"betrag":-753,"text":"PayPal: real angekommen 187,47 statt 195,00 gebucht (Gebühren + fehlende Zahlung)"}],"notiz":"ABRECHNUNG 26.11. (korrigiert): Bar 108,00, PayPal real 187,47. Gewinn 169,91 (ohne 6,00 Trinkgeld). Verein 104,96 (Hälfte 84,96 + 20,00 Schuld Moritz). Moritz 70,95 (Hälfte 84,95 + 6,00 Trinkgeld − 20,00 Schuld). Einkauf 415,12: Achtel 92,00, Bier n Roll 101,45 (+23,70 Pfand), Frischeparadies 158,86, Selgros Ware 62,81. Pfandspende 21,57 und Suppen-Ausgleich 4,25 nicht eingerechnet. Am 30.11. wurden Moritz 73,95 ausgezahlt (vor Korrektur), richtig 70,95: 3,00 werden am 03.12. verrechnet.","gebuehrenErfasst":true},"2026-12-03":{"datum":"2026-12-03","einkauf":10175,"verbrauch":5228,"sonstiges":[{"betrag":-58,"text":"PayPal-Gebühren (real, laut PayPal)"},{"betrag":100,"text":"Trinkgeld per PayPal, nicht gebucht (Zahlung 33,00 statt 32,00)"}],"notiz":"ABRECHNUNG 03.12. (laut PayPal geprüft): Bar 202,00, PayPal real 64,50 brutto / 63,92 netto (2 Zahlungen erst 04.12. 00:48–00:49). Trinkgeld 15,50 (14,50 gebucht + 1,00 extra per PayPal). Getränke-Gewinn 156,75 − Holzbriketts 6×4,49=26,94 − Teelichter 3,99 = 125,82, je Hälfte 62,91. Moritz 85,62 (62,91 + 15,50 Trinkgeld + 7,21 Ausgleich denn's) − 3,00 Korrektur 26.11. = 82,62 auszahlen. Verein 57,56 (62,91 − 5,35 Verlust Dal: 4 Teller 16,00, Zutaten 21,35). Briketts+Teelichter 30,93 und Bier n Roll 49,47 (+4,50 Pfand) aus Vereinsgeld. Wechselgeld nicht gezählt.","gebuehrenErfasst":true}},"buch1203":[{"id":"seed1203_00","abend":"2026-12-03","ts":"2026-12-03T23:49:00.000Z","zahl":"paypal","summe":100,"items":[{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1203_01","abend":"2026-12-03","ts":"2026-12-03T23:49:00.000Z","zahl":"paypal","summe":600,"items":[{"n":"Hofmann Pils","p":300,"q":2}]},{"id":"seed1203_02","abend":"2026-12-03","ts":"2026-12-03T23:48:00.000Z","zahl":"paypal","summe":3200,"items":[{"n":"Hofmann Pils","p":300,"q":4},{"n":"Weinschorle","p":400,"q":4},{"n":"Suppe","p":400,"q":1}]},{"id":"seed1203_03","abend":"2026-12-03","ts":"2026-12-03T23:22:00.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1203_04","abend":"2026-12-03","ts":"2026-12-03T23:17:00.000Z","zahl":"bar","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":1},{"n":"Hofmann Pils","p":300,"q":1}]},{"id":"seed1203_05","abend":"2026-12-03","ts":"2026-12-03T23:17:00.000Z","zahl":"bar","summe":1600,"items":[{"n":"Suppe","p":400,"q":1},{"n":"Wein spezial","p":600,"q":1},{"n":"Hofmann Export","p":300,"q":1},{"n":"Hofmann Pils","p":300,"q":1}]},{"id":"seed1203_06","abend":"2026-12-03","ts":"2026-12-03T23:15:00.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1203_07","abend":"2026-12-03","ts":"2026-12-03T22:59:00.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1203_08","abend":"2026-12-03","ts":"2026-12-03T22:58:00.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1203_09","abend":"2026-12-03","ts":"2026-12-03T22:47:00.000Z","zahl":"bar","summe":700,"items":[{"n":"Hofmann Pils","p":300,"q":2},{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1203_10","abend":"2026-12-03","ts":"2026-12-03T22:43:00.000Z","zahl":"bar","summe":700,"items":[{"n":"Hofmann Pils","p":300,"q":2},{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1203_11","abend":"2026-12-03","ts":"2026-12-03T22:29:00.000Z","zahl":"bar","summe":900,"items":[{"n":"Hofmann Export","p":300,"q":3}]},{"id":"seed1203_12","abend":"2026-12-03","ts":"2026-12-03T21:55:00.000Z","zahl":"bar","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":2}]},{"id":"seed1203_13","abend":"2026-12-03","ts":"2026-12-03T21:50:00.000Z","zahl":"bar","summe":700,"items":[{"n":"Alkoholfrei 0,5","p":300,"q":1},{"n":"Suppe","p":400,"q":1}]},{"id":"seed1203_14","abend":"2026-12-03","ts":"2026-12-03T21:45:00.000Z","zahl":"bar","summe":900,"items":[{"n":"Hofmann Export","p":300,"q":3}]},{"id":"seed1203_15","abend":"2026-12-03","ts":"2026-12-03T21:41:00.000Z","zahl":"paypal","summe":300,"items":[{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1203_16","abend":"2026-12-03","ts":"2026-12-03T21:40:00.000Z","zahl":"paypal","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":2}]},{"id":"seed1203_17","abend":"2026-12-03","ts":"2026-12-03T21:38:00.000Z","zahl":"bar","summe":600,"items":[{"n":"Wein rot","p":500,"q":1},{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1203_18","abend":"2026-12-03","ts":"2026-12-03T21:31:00.000Z","zahl":"bar","summe":400,"items":[{"n":"Suppe","p":400,"q":1}]},{"id":"seed1203_19","abend":"2026-12-03","ts":"2026-12-03T21:31:00.000Z","zahl":"bar","summe":900,"items":[{"n":"Hofmann Pils","p":300,"q":1},{"n":"Hofmann Export","p":300,"q":2}]},{"id":"seed1203_20","abend":"2026-12-03","ts":"2026-12-03T21:26:00.000Z","zahl":"bar","summe":1600,"items":[{"n":"Freimeister Wodka","p":300,"q":3},{"n":"Helmut Roter Wermut","p":500,"q":1},{"n":"Trinkgeld","p":200,"q":1}]},{"id":"seed1203_21","abend":"2026-12-03","ts":"2026-12-03T21:21:00.000Z","zahl":"bar","summe":400,"items":[{"n":"Hofmann Export","p":300,"q":1},{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1203_22","abend":"2026-12-03","ts":"2026-12-03T21:09:00.000Z","zahl":"privat","summe":600,"items":[{"n":"Alkoholfrei 0,5","p":300,"q":2}]},{"id":"seed1203_23","abend":"2026-12-03","ts":"2026-12-03T21:07:00.000Z","zahl":"bar","summe":600,"items":[{"n":"Hofmann Export","p":300,"q":2}]},{"id":"seed1203_24","abend":"2026-12-03","ts":"2026-12-03T21:02:00.000Z","zahl":"bar","summe":1200,"items":[{"n":"Wein spezial","p":600,"q":1},{"n":"Wein rot","p":500,"q":1},{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1203_25","abend":"2026-12-03","ts":"2026-12-03T20:52:00.000Z","zahl":"bar","summe":600,"items":[{"n":"Hofmann Pils","p":300,"q":1},{"n":"Alkoholfrei 0,5","p":300,"q":1}]},{"id":"seed1203_26","abend":"2026-12-03","ts":"2026-12-03T20:50:00.000Z","zahl":"paypal","summe":900,"items":[{"n":"Hofmann Export","p":300,"q":3}]},{"id":"seed1203_27","abend":"2026-12-03","ts":"2026-12-03T20:42:00.000Z","zahl":"bar","summe":2000,"items":[{"n":"Weinschorle","p":400,"q":1},{"n":"Berta Grappa Monpra","p":300,"q":1},{"n":"Helmut Roter Wermut","p":500,"q":1},{"n":"Hofmann Pils","p":300,"q":2},{"n":"Trinkgeld","p":200,"q":1}]},{"id":"seed1203_28","abend":"2026-12-03","ts":"2026-12-03T20:41:00.000Z","zahl":"bar","summe":300,"items":[{"n":"Hofmann Pils","p":300,"q":1}]},{"id":"seed1203_29","abend":"2026-12-03","ts":"2026-12-03T20:30:00.000Z","zahl":"bar","summe":100,"items":[{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1203_30","abend":"2026-12-03","ts":"2026-12-03T20:30:00.000Z","zahl":"bar","summe":1800,"items":[{"n":"Hofmann Pils","p":300,"q":1},{"n":"Hofmann Export","p":300,"q":5}]},{"id":"seed1203_31","abend":"2026-12-03","ts":"2026-12-03T20:12:00.000Z","zahl":"paypal","summe":50,"items":[{"n":"Trinkgeld","p":50,"q":1}]},{"id":"seed1203_32","abend":"2026-12-03","ts":"2026-12-03T20:12:00.000Z","zahl":"paypal","summe":600,"items":[{"n":"Alkoholfrei 0,5","p":300,"q":1},{"n":"Hofmann Export","p":300,"q":1}]},{"id":"seed1203_33","abend":"2026-12-03","ts":"2026-12-03T19:50:00.000Z","zahl":"bar","summe":1300,"items":[{"n":"Hofmann Export","p":300,"q":4},{"n":"Trinkgeld","p":100,"q":1}]},{"id":"seed1203_34","abend":"2026-12-03","ts":"2026-12-03T19:17:00.000Z","zahl":"bar","summe":200,"items":[{"n":"Trinkgeld","p":200,"q":1}]},{"id":"seed1203_35","abend":"2026-12-03","ts":"2026-12-03T19:16:00.000Z","zahl":"bar","summe":300,"items":[{"n":"Alkoholfrei 0,5","p":300,"q":1}]},{"id":"seed1203_36","abend":"2026-12-03","ts":"2026-12-03T18:27:00.000Z","zahl":"privat","summe":300,"items":[{"n":"Alkoholfrei 0,5","p":300,"q":1}]}]};
function applySeed(){if(local.get("seed1",0))return;
 const ids={};buch.forEach(b=>ids[b.id]=1);const has1126=buch.some(b=>b.abend==="2026-11-26");
 if(!has1126)SEED.buch.forEach(b=>{if(!ids[b.id])buch.push(b)});
 const has1203=buch.some(b=>b.abend==="2026-12-03");if(!has1203)SEED.buch1203.forEach(b=>{if(!ids[b.id])buch.push(b)});
 Object.keys(SEED.abende).forEach(t=>{const cur=abende[t]||{};const sd=SEED.abende[t];const o={};Object.keys(sd).forEach(k=>o[k]=sd[k]);if(cur.anfang)o.anfang=cur.anfang;abende[t]=o});
 local.set("buch",buch);local.set("abende",abende);local.set("seed1",1)}
applySeed();render();
try{var ac=window.applicationCache;if(ac){ac.addEventListener("updateready",function(){try{ac.swapCache()}catch(e){}location.reload()});try{ac.update()}catch(e){}}}catch(e){}
(async()=>{for(const k of ["buch","abende","karte"]){const v=await idb.get(k);const cur=localStorage.getItem("bb_"+k);
 if(v!==undefined&&!cur){try{localStorage.setItem("bb_"+k,JSON.stringify(v))}catch(e){}if(k==="buch")buch=v;if(k==="abende")abende=v;if(k==="karte")karte=v}
 else if(v===undefined&&cur)idb.set(k,JSON.parse(cur))}render();syncStatus();doSync()})();
(function(){var m=/[#&]t=([A-Za-z0-9_]+)/.exec(location.hash||"");if(m){try{if(localStorage.getItem("bb_token")!==m[1]){localStorage.setItem("bb_token",m[1]);setTimeout(function(){warn("Schlüssel gespeichert ✓ – Sicherung läuft, sobald Internet da ist.")},500)}}catch(e){}}})();
/* Automatische Sicherung nach GitHub, sobald Internet da ist */
const REPO="moschle/broiler-kasse-daten";
const dev=(()=>{let d=localStorage.getItem("bb_dev");if(!d){d="ipad-"+Math.random().toString(36).slice(2,8);try{localStorage.setItem("bb_dev",d)}catch(e){}}return d})();
let syncT;function planSync(){clearTimeout(syncT);syncT=setTimeout(doSync,4000)}
function syncStatus(){const s=local.get("sync",{});const tok=localStorage.getItem("bb_token");const n=buch.filter(b=>!s.ts||b.ts>s.stand).length;
 const el=$("syncInfo");if(el)el.textContent=!tok?"Automatische Sicherung noch nicht eingerichtet (unten bei Karte).":s.ts?("Zuletzt gesichert: "+new Date(s.ts).toLocaleString("de-DE")+(n?" · "+n+" neue Bons warten auf Internet":" · alles gesichert")):"Noch nie gesichert – wartet auf Internet.";
 const old=buch.some(b=>(!s.ts||b.ts>s.stand)&&Date.now()-Date.parse(b.ts)>36*3600e3);
 warn(tok&&old?"Einige Bons sind seit über 36 Stunden nicht gesichert. iPad kurz ins WLAN bringen und die Kasse öffnen.":"")}
async function doSync(){const tok=localStorage.getItem("bb_token");syncStatus();if(!tok||!navigator.onLine)return;
 const path="sicherung/"+dev+".json",url="https://api.github.com/repos/"+REPO+"/contents/"+path,h={Authorization:"Bearer "+tok,Accept:"application/vnd.github+json"};
 const stand=buch.reduce((m,b)=>b.ts>m?b.ts:m,"");
 const body=JSON.stringify({geraet:dev,gesichert:new Date().toISOString(),buchungen:buch,abende,karte},null,1);
 try{let sha;const g=await xhr("GET",url+"?t="+Date.now(),h);if(g.ok)sha=(await g.json()).sha;else if(g.status!==404)throw g.status;
  const b64=btoa(unescape(encodeURIComponent(body)));
  const r=await xhr("PUT",url,h,JSON.stringify({message:"Sicherung "+new Date().toLocaleString("de-DE"),content:b64,sha}));
  if(!r.ok)throw r.status;local.set("sync",{ts:Date.now(),stand});syncStatus()}
 catch(e){const el=$("syncInfo");const why=e===401?"Schlüssel ungültig oder abgelaufen":(e===403||e===404)?"Schlüssel hat keinen Schreibzugriff auf broiler-kasse-daten (beim Schlüssel: Repository broiler-kasse-daten, Contents: Read and write)":e==="Netz"?"keine Verbindung zu GitHub (Internet an?)":"Fehler "+e;if(el)el.textContent="Sicherung fehlgeschlagen: "+why+".";warn("Sicherung fehlgeschlagen: "+why)}}
addEventListener("online",doSync);setInterval(doSync,5*60e3);document.addEventListener("visibilitychange",()=>{if(!document.hidden)doSync()});
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
function showTxt(t){let ta=document.getElementById("expTxt");if(!ta){ta=document.createElement("textarea");ta.id="expTxt";ta.style.cssText="width:100%;height:220px;font:13px monospace;margin-top:8px";document.getElementById("csvMsg").parentNode.appendChild(ta)}ta.value=t;ta.focus();ta.setSelectionRange(0,t.length);document.getElementById("csvMsg").textContent="Text ist markiert: lange drücken → Kopieren, dann in eine Nachricht einfügen."}
