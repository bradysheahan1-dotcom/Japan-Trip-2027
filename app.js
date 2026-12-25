"use strict";
{
const T=window.TRIP, $=s=>document.querySelector(s), main=$("#main");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt()+";");
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem("jt-"+k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem("jt-"+k,JSON.stringify(v));return true}catch{return false}};
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const dt=s=>{const[y,m,d]=s.split("-");return new Date(+y,m-1,+d)};
const fmt=(s,o)=>dt(s).toLocaleDateString("en-US",o||{weekday:"short",month:"short",day:"numeric"});
const place=id=>T.places.find(p=>p.id===id);

/* ---- money: every yen price also shows dollars, every dollar price also shows yen ---- */
let rate=load("rate",null);
if(!rate||!(rate.yen>0)||(!rate.manual&&rate.date<T.rate.date))rate={...T.rate};
const yen=n=>"¥"+Math.round(n).toLocaleString("en-US");
const usd=n=>"$"+(Math.abs(n)<10&&n%1?n.toFixed(2):Math.round(n).toLocaleString("en-US"));
const num=s=>+String(s).replace(/,/g,"");
const both=t=>esc(t).replace(/(C?)([¥$])([\d,]*\d)(?:–[¥$]?([\d,]*\d))?/g,(m,ca,c,a,b)=>{
  if(ca)return m;
  const f=c==="¥"?x=>usd(num(x)/rate.yen):x=>yen(Math.round(num(x)*rate.yen/100)*100);
  return m+' <span class="usd">('+f(a)+(b?"–"+f(b):"")+")</span>"});
async function getRate(){
  if(rate.manual)return;
  try{
    const r=await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=JPY");
    if(!r.ok)return;const j=await r.json(),y=+(j.rates?.JPY??j.rate);
    if(y>50&&y<400){const was=rate.yen;rate={yen:y,date:j.date||iso(new Date()),live:true};save("rate",rate);if(was!==y&&!typing())draw(true)}
  }catch{}
}
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"");

/* ---- shared pieces ---- */
const maps=p=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.addr?p.ja+" "+p.addr:p.ja||p.name+" "+(p.area||"")+" "+T.cities[p.city].en);
const go=p=>"https://www.google.com/maps/dir/?api=1&travelmode=transit&destination="+encodeURIComponent(p.ja+" "+(p.addr||""));
const booked=p=>!!hb[p.id]?.booked;
const tag=p=>p.type!=="stay"?"":p.alt?' <span class="tag">Backup</span>':booked(p)?' <span class="tag good">Booked</span>':' <span class="tag bad">Not booked</span>';
const item=p=>`<details class="place"><summary><span><b>${esc(p.name)}</b>${tag(p)}<small>${[p.area&&esc(p.area),p.price&&both(p.price)].filter(Boolean).join(" · ")||both(p.note)}</small></span></summary>
<div class="more"><p>${both(p.note||"")}</p>${p.addr?`<p class="dim" lang="ja">${esc(p.addr)}</p>`:""}<div class="row"><a class="btn" target="_blank" rel="noopener" href="${esc(maps(p))}">Map</a>${p.ja?`<button data-show="${p.id}">Show in Japanese</button>`:""}${p.tel?`<a class="btn" href="tel:${p.tel}">Call</a>`:""}${p.url?`<a class="btn" target="_blank" rel="noopener" href="${esc(p.url)}">Website</a>`:""}</div></div></details>`;
const KINDS={see:"Things to do",eat:"Food",night:"Bars and clubs",nintendo:"Nintendo",car:"Cars",stay:"Hotels"};
const inCity=(c,k)=>T.places.filter(p=>p.city===c&&(!k||p.type===k));
// the stops of the trip, in order: Tokyo appears twice
const stops=[];T.days.forEach(d=>{const l=stops[stops.length-1];if(l&&l.city===d.city)l.days.push(d);else stops.push({city:d.city,days:[d]})});
const span=ds=>ds.length>1?fmt(ds[0].d,{month:"short",day:"numeric"})+" to "+fmt(ds[ds.length-1].d,{month:"short",day:"numeric"}):fmt(ds[0].d,{month:"short",day:"numeric"});
const row=x=>`<button class="day ${x.d===today()?"now":""}" style="--c:${T.cities[x.city].color}" data-open="${x.d}"><span><small>${fmt(x.d,{weekday:"short"})}</small><b>${dt(x.d).getDate()}</b></span><span><b class="t">${esc(x.t)}</b><small>${x.book?"Needs a booking: "+esc(x.book):"Night: "+both(x.night)}</small></span></button>`;
const tint=c=>document.documentElement.style.setProperty("--c",T.cities[c].color);
const check=(id,t,sub)=>`<label class="check"><input type="checkbox" id="${id}" data-check="${id}" ${done[id]?"checked":""}><span><b>${both(t)}</b>${sub?`<span class="dim">${both(sub)}</span>`:""}</span></label>`;
let done=load("done",{}), spend=load("spend",[]), hb=load("hotels",{}), day=null;
const today=()=>iso(new Date());
const cats=["Food","Drinks and clubs","Trains","Hotels","Tickets","Shopping","Other"];

/* ---- views ---- */
const V={
today(){
  const now=today(), inTrip=now>=T.start&&now<=T.end;
  day=day||(inTrip?now:T.start);
  let i=T.days.findIndex(x=>x.d===day);if(i<0)i=0;
  const x=T.days[i],c=T.cities[x.city],pv=T.days[i-1],nx=T.days[i+1],left=Math.round((dt(T.start)-dt(now))/864e5);
  tint(x.city);const bed=x.at.map(place).find(p=>p?.type==="stay");
  const due=T.book.filter(b=>!done[b.id]).sort((a,b)=>a.by<b.by?-1:1).slice(0,3);
  const top=left>0&&day===T.start?`<h2>${left} days to go</h2>${due.length?due.map(b=>check(b.id,b.what,"By "+fmt(b.by)+(b.note?". "+b.note:""))).join(""):"<p>Everything on the list is booked.</p>"}<h2>First day</h2>`:"";
  return top+`<section class="sign"><div class="top"><div class="ja" lang="ja">${c.ja}</div><div class="en">${c.en}</div><div class="when">${fmt(x.d,{weekday:"long",month:"long",day:"numeric"})}${x.d===now?", today":""}</div></div><div class="band"><i></i></div>
<div class="ends"><button data-day="${pv?.d||""}" ${pv?"":"disabled"}>‹ ${pv?fmt(pv.d):"Start"}</button><button data-day="${nx?.d||""}" ${nx?"":"disabled"}>${nx?fmt(nx.d):"End"} ›</button></div></section>
<div class="plan"><div><b>Day</b><span>${both(x.day)}</span></div><div><b>Night</b><span>${both(x.night)}</span></div>${x.book?`<div><b>Ticket</b><span>${esc(x.book)} <span class="dim">must be booked ahead</span></span></div>`:""}</div>
<div class="quick">${bed?`<a class="btn main" target="_blank" rel="noopener" href="${esc(go(bed))}">Take me to the hotel</a>`:""}${x.city!=="travel"?`${inCity(x.city,"night").length?`<a class="btn" href="#${x.city}-night">Bars and clubs</a>`:""}<a class="btn" href="#${x.city}">More in ${c.en}</a>`:""}</div>
${inTrip&&day!==now?'<button data-day="'+now+'">Back to today</button>':""}
${x.at.length?"<h2>Places for this day</h2>"+x.at.map(place).filter(Boolean).map(item).join(""):""}`},
dates(){
  const first=dt(T.start);first.setDate(first.getDate()-first.getDay());
  let h="";
  for(let w=new Date(first);iso(w)<=T.end;w.setDate(w.getDate()+7)){
    const wk=[...Array(7)].map((_,i)=>{const d=new Date(w);d.setDate(d.getDate()+i);return iso(d)}).map(d=>({d,x:T.days.find(x=>x.d===d)}));
    h+=`<div class="week">${wk.map(({d,x},i)=>x?`<button style="grid-column:${i+1}" class="${d===today()?"now":""}" data-open="${d}" aria-label="${fmt(d,{weekday:"long",month:"long",day:"numeric"})}, ${T.cities[x.city].en}: ${esc(x.t)}${x.book?", needs a booking":""}">${dt(d).getDate()}${x.book?"<i></i>":""}</button>`:`<span style="grid-column:${i+1}" class="off">${dt(d).getDate()}</span>`).join("")}`;
    for(let i=0;i<7;){const x=wk[i].x;if(!x){i++;continue}let n=1;while(wk[i+n]?.x?.city===x.city)n++;h+=`<span class="run" style="grid-column:${i+1}/span ${n};background:${T.cities[x.city].color}">${x.city==="travel"?"Travel":T.cities[x.city].en}</span>`;i+=n}
    h+="</div>"}
  return `<h2>May and June 2027</h2><div class="week names">${"SMTWTFS".split("").map(x=>`<span>${x}</span>`).join("")}</div>${h}<p class="dim"><i class="dot"></i> needs a ticket or booking. Tap a date to open it.</p>`+
  stops.map(s=>`<h2>${T.cities[s.city].en} <span class="dim">${span(s.days)}</span></h2>${s.days.map(row).join("")}`).join("")},
cities(){
  const now=today(),seen=new Set();
  return `<h2>Where are you?</h2><input id="find" type="search" placeholder="Search bars, food, sights, hotels" aria-label="Search all places" autocomplete="off"><div id="found"></div><div id="line" class="line">${stops.filter(s=>s.city!=="travel").map(s=>{const c=T.cities[s.city],here=s.days.some(d=>d.d===now);const back=seen.has(s.city);seen.add(s.city);
  return `<a href="#${s.city}" style="--c:${c.color}" class="${here?"here":""}"><i></i><span><b>${c.en}</b> <span lang="ja">${c.ja}</span>${here?' <span class="tag">You are here</span>':""}<small>${span(s.days)}. ${back?"Second stay, for shopping and a last night out":esc(c.about)}</small></span></a>`}).join("")}</div>`},
city(c){
  const C=T.cities[c],ds=T.days.filter(d=>d.city===c),mine=stops.filter(s=>s.city===c);tint(c);
  return `<a class="back" href="#cities">‹ All cities</a><section class="sign"><div class="top"><div class="ja" lang="ja">${C.ja}</div><div class="en">${C.en}</div><div class="when">${mine.map(s=>span(s.days)).join(", then ")}</div></div><div class="band"><i></i></div></section>
<div class="tiles">${Object.entries(KINDS).map(([k,n])=>{const m=inCity(c,k).length;return m?`<a href="#${c}-${k}"><b>${n}</b><span>${m}</span></a>`:""}).join("")}</div>
<h2>Our days here</h2>${ds.map(row).join("")}`},
kind(c,k){
  const list=inCity(c,k);tint(c);const areas=k==="night"&&list.length>4?[...new Set(list.map(p=>p.area))]:null;
  return `<a class="back" href="#${c}">‹ ${T.cities[c].en}</a><h2>${KINDS[k]} in ${T.cities[c].en}</h2><div class="chips">${Object.entries(KINDS).filter(([x])=>inCity(c,x).length).map(([x,n])=>`<a class="btn" href="#${c}-${x}" ${x===k?'aria-current="true"':""}>${n}</a>`).join("")}</div>`+
  (areas?areas.map(a=>`<h3 class="area">${esc(a)}</h3>`+list.filter(p=>p.area===a).map(item).join("")).join(""):list.map(item).join(""))+
  (k==="night"?'<p class="dim">Trains stop around midnight and restart around 5:00. Never follow someone who approaches you on the street.</p>':"")},
hotels(){
  const st=T.places.filter(p=>p.in).sort((a,b)=>a.in<b.in?-1:1),alt=T.places.filter(p=>p.alt),n=p=>Math.round((dt(p.out)-dt(p.in))/864e5),sum=st.reduce((t,p)=>t+p.yen*n(p),0),ok=st.filter(booked).length;
  const soon=st.filter(p=>booked(p)&&hb[p.id].free>=today()).sort((a,b)=>hb[a.id].free<hb[b.id].free?-1:1)[0];
  return `<h2>Hotels</h2><div class="big">${ok} of ${st.length} booked</div><div class="bar"><i style="width:${ok/st.length*100}%"></i></div><p>About ${both(yen(sum))} for two, or ${both(yen(sum/2))} each. These are estimates until you book.</p>${soon?`<p><b>Next free-cancel deadline: ${fmt(hb[soon.id].free)}</b>, ${esc(soon.name)}</p>`:""}
<p class="dim">Choose “free cancellation” and “pay at the hotel” when you can. The cheapest rate is often non-refundable.</p>`+
  st.map(p=>{const h=hb[p.id]||{},c=T.cities[p.city];return `<section class="hotel" style="--c:${c.color}"><div class="dim">${fmt(p.in)} to ${fmt(p.out)}, ${n(p)} ${n(p)===1?"night":"nights"}, ${c.en}</div><h3>${esc(p.name)}</h3><p>${p.special?`<span class="tag">${p.special}</span>`:""}${tag(p)}</p><p><b>${both(p.price)}</b></p>
<div class="row"><a class="btn" target="_blank" rel="noopener" href="${esc(maps(p))}">Map</a><button data-show="${p.id}">Show in Japanese</button><a class="btn" target="_blank" rel="noopener" href="${esc(p.url)}">Website</a></div>
<details ${openH===p.id?"open":""} data-h="${p.id}"><summary>Details and my booking</summary><p>${both(p.note)}</p><p><b>Cancelling:</b> ${both(p.cancel)}</p>
<label class="check"><input type="checkbox" data-hb="booked" data-id="${p.id}" id="hb-${p.id}" ${h.booked?"checked":""}><span><b>We booked this</b></span></label>
<label class="field">Free to cancel until<input type="date" data-hb="free" data-id="${p.id}" id="hf-${p.id}" value="${esc(h.free)}"></label>
<label class="field">Booking number<input data-hb="ref" data-id="${p.id}" id="hr-${p.id}" autocomplete="off" value="${esc(h.ref)}"></label><p class="dim">Saved on this phone only. It never goes online.</p></details></section>`}).join("")+
  `<h2>Backups</h2>${alt.map(item).join("")}`},
money(){
  const tot=spend.reduce((a,s)=>a+s.yen,0),pc=Math.min(100,tot/T.budget*100),by={};spend.forEach(s=>by[s.cat]=(by[s.cat]||0)+s.yen);
  const v=load("conv","1000");
  return `<h2>Yen and dollars</h2><div class="conv"><label for="cy">¥<input id="cy" inputmode="decimal" autocomplete="off" value="${esc(v)}" aria-label="Yen"></label><label for="cd">$<input id="cd" inputmode="decimal" autocomplete="off" value="${num(v)?(num(v)/rate.yen).toFixed(2):""}" aria-label="US dollars"></label>
<div class="dim">$1 = ¥${rate.yen.toFixed(2)}, ${rate.manual?"set by you":(rate.live?"rate from ":"saved rate from ")+fmt(rate.date,{month:"short",day:"numeric",year:"numeric"})}. ${rate.manual?"":"Updates when you are online. "}Your card’s rate will differ a little.</div>
<div><button id="setrate">${rate.manual?"Use the live rate":"Set my own rate"}</button></div></div>
<table><tbody>${[100,500,1000,3000,5000,10000,20000].map(n=>`<tr><td>${yen(n)}</td><td>${usd(n/rate.yen)}</td></tr>`).join("")}</tbody></table>
<h2>My spending</h2><div class="big">${yen(tot)} <span class="usd" style="font-size:20px">(${usd(tot/rate.yen)})</span></div><div class="bar"><i style="width:${pc}%"></i></div><p class="dim">${tot>T.budget?both(yen(tot-T.budget)+" over"):both(yen(T.budget-tot)+" left")} from a budget of ${both(yen(T.budget))} each. Saved on this phone only.</p>
<form class="spend" id="spend"><input id="sy" inputmode="numeric" placeholder="Yen" aria-label="Amount in yen" autocomplete="off" required><select id="sc" aria-label="Type">${cats.map(c=>`<option>${c}</option>`).join("")}</select><input id="sn" class="wide" placeholder="What was it? (optional)" aria-label="Note" autocomplete="off" maxlength="80"><button class="main wide">Add</button></form>
${spend.length?`<table><tbody>${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c,n])=>`<tr><td><b>${esc(c)}</b></td><td>${both(yen(n))}</td></tr>`).join("")}</tbody></table><h2>Entries</h2>${[...spend].reverse().map(s=>`<div class="call"><span>${esc(s.note||s.cat)}<br><span class="dim">${fmt(s.date)}, ${both(yen(s.yen))}</span></span><button data-del="${s.id}">Remove</button></div>`).join("")}<p><button id="copy">Copy list as a backup</button></p>`:""}`},
info(){
  const sw=state.sw;
  return `<h2>Emergency</h2>${T.help.map(h=>`<div class="call"><span><b>${h[0]}</b>${h[2]?`<br><span class="dim">${h[2]}</span>`:""}</span><a class="btn" href="tel:${h[1]}">${h[1]}</a></div>`).join("")}
<h2>Say it in Japanese</h2><p class="dim">Tap one to show it full screen.</p>${T.phrases.map((p,i)=>`<button class="phrase" data-phrase="${i}"><b>${p[0]}</b><span lang="ja">${p[1]}</span><br><span class="dim">${p[2]}</span></button>`).join("")}
<h2>Good to know</h2>${T.tips.map(t=>`<details><summary>${t[0]}</summary><ul>${t[1].map(x=>`<li>${both(x)}</li>`).join("")}</ul></details>`).join("")}
<h2>Book by</h2>${[...T.book].sort((a,b)=>a.by<b.by?-1:1).map(b=>check(b.id,b.what,"By "+fmt(b.by)+(b.note?". "+b.note:""))).join("")}
<h2>Pack</h2>${T.pack.map(p=>check(p[0],p[1])).join("")}
<h2>My notes</h2><textarea id="notes" rows="5" aria-label="My notes" placeholder="Saved on this phone only">${esc(load("notes",""))}</textarea>
<h2>This app</h2><p>${sw==="ready"?"Saved on this phone. It works without internet.":sw==="none"?"This copy needs internet. The version you install from its own link works offline.":"Saving for offline use…"}</p><p class="dim">Version ${esc(T.version)}, plan updated ${fmt(T.updated,{month:"short",day:"numeric",year:"numeric"})}.</p>
<details><summary>Put it on your home screen</summary><ul><li><b>Pixel:</b> open the link in Chrome, tap the three dots, then “Add to home screen” or “Install app”.</li><li><b>iPhone:</b> open the link in Safari, tap Share, then “Add to Home Screen”. Leave “Open as Web App” on.</li><li>Open it once from the new icon while online. Then test it in airplane mode.</li></ul></details>`}
};
const state={sw:"wait"};
let view="today",openH=null;
function draw(keep){
  const y=scrollY,h=location.hash.slice(1),[c,k]=h.split("-");let html;
  if(T.cities[c]&&c!=="travel"){view="cities";html=k&&KINDS[k]&&inCity(c,k).length?V.kind(c,k):V.city(c)}
  else{view=["dates","cities","hotels","money","info"].includes(h)?h:"today";html=V[view]()}
  main.innerHTML=html;
  document.querySelectorAll("nav a").forEach(a=>a.hash==="#"+view?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  scrollTo(0,keep?y:0)}
function showCard(html){$("#cardbody").innerHTML=html;$("#card").showModal();navigator.wakeLock?.request("screen").then(l=>$("#card").addEventListener("close",()=>l.release(),{once:true})).catch(()=>{})}

/* ---- events ---- */
addEventListener("hashchange",()=>draw());
main.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.day){day=d.day;draw()}
  else if(d.open){day=d.open;location.hash="today"}
  else if(d.show){const p=place(d.show);showCard(`<div class="ask" lang="ja">ここへ行きたいです。お願いします。</div><div class="jn" lang="ja">${esc(p.ja)}</div>${p.addr?`<div class="ja2" lang="ja">${esc(p.addr.replace(/-/g,"\u2011"))}</div>`:""}${p.tel?`<div class="ja2">${p.tel}</div>`:""}<div class="en2">I would like to go here, please.<br>${esc(p.name)}</div>`)}
  else if(d.phrase){const p=T.phrases[d.phrase];showCard(`<div class="jn" lang="ja">${p[1]}</div><div class="en2">${p[0]}<br>${p[2]}</div>`)}
  else if(d.del){if(b.dataset.sure){spend=spend.filter(s=>s.id!==d.del);save("spend",spend);draw(true)}else{b.dataset.sure=1;b.textContent="Tap again"}}
  else if(b.id==="setrate"){
    if(rate.manual){rate={...T.rate};save("rate",rate);draw(true);getRate()}
    else{b.outerHTML='<form id="rf" style="display:flex;gap:8px"><input id="rv" inputmode="decimal" aria-label="Yen for one dollar" placeholder="Yen for $1"><button class="main">Save</button></form>';$("#rv").focus()}}
  else if(b.id==="copy"){const t=spend.map(s=>[s.date,s.cat,s.yen,s.note].join("\t")).join("\n");navigator.clipboard.writeText(t).then(()=>b.textContent="Copied",()=>b.textContent="Copy did not work")}
});
main.addEventListener("submit",e=>{
  e.preventDefault();
  if(e.target.id==="rf"){const v=num($("#rv").value);if(v>50&&v<400){rate={yen:v,date:today(),manual:true};save("rate",rate);draw(true)}else $("#rv").setAttribute("placeholder","Try a number like 162"),$("#rv").value=""}
  if(e.target.id==="spend"){const v=num($("#sy").value.replace(/[¥\s]/g,""));if(!(v>0)){$("#sy").value="";$("#sy").focus();return}
    spend.push({id:Date.now()+"",yen:Math.round(v),cat:$("#sc").value,note:$("#sn").value.trim(),date:today()});
    const ok=save("spend",spend);draw(true);if(!ok)$("#spend").insertAdjacentHTML("afterend","<p>This phone is not letting the app save. Your entry will be lost when you close it.</p>")}
});
main.addEventListener("input",e=>{
  const t=e.target,v=num(t.value.replace(/[¥$\s]/g,""));
  if(t.id==="cy"){$("#cd").value=v?(v/rate.yen).toFixed(2):"";save("conv",t.value)}
  if(t.id==="cd"){const y=v?Math.round(v*rate.yen).toLocaleString("en-US"):"";$("#cy").value=y;save("conv",y)}
  if(t.id==="find"){const q=t.value.trim().toLowerCase(),r=q?T.places.filter(p=>[p.name,p.area,p.note,KINDS[p.type],T.cities[p.city].en,p.ja].join(" ").toLowerCase().includes(q)):[];
    $("#line").hidden=!!q;$("#found").innerHTML=q?r.map(p=>item(p)).join("")||"<p>Nothing matches. Try a shorter word, like ramen or club.</p>":""}
  if(t.id==="notes")save("notes",t.value)});
main.addEventListener("focusin",e=>{if(e.target.id==="cy"||e.target.id==="cd")e.target.select()});
main.addEventListener("toggle",e=>{const h=e.target.dataset?.h;if(h){if(e.target.open)openH=h;else if(openH===h)openH=null}},true);
main.addEventListener("change",e=>{const f=e.target.dataset?.hb;if(f){const id=e.target.dataset.id;hb[id]={...hb[id],[f]:f==="booked"?e.target.checked:e.target.value.trim()};save("hotels",hb);if(f!=="ref")draw(true)}const c=e.target.dataset?.check;if(c){done[c]=e.target.checked;save("done",done)}});
document.querySelector('nav a[href="#today"]').onclick=()=>{day=null;if(view==="today")draw()};
$("#close").onclick=()=>$("#card").close();
$("#update").onclick=()=>location.reload();

/* ---- online, offline and updates ---- */
const net=()=>$("#net").textContent=navigator.onLine?"Online":"Offline, using saved copy";
async function look(){
  if(!navigator.onLine)return;getRate();
  try{const r=await fetch("trip.js?check="+Date.now(),{cache:"no-store"});if(!r.ok)return;
    const m=(await r.text()).match(/version:\s*"([^"]+)"/);if(m&&m[1]!==T.version)$("#update").hidden=false}catch{}}
addEventListener("online",()=>{net();look()});addEventListener("offline",net);
document.addEventListener("visibilitychange",()=>{if(!document.hidden){net();look();if(!typing()&&view==="today")draw(true)}});
net();draw();look();
const setSW=s=>{state.sw=s;if(view==="info"&&!typing())draw(true)};
try{
  navigator.serviceWorker.register("sw.js").then(()=>navigator.serviceWorker.ready).then(()=>setSW("ready")).catch(()=>setSW("none"));
  navigator.storage?.persist?.().catch(()=>{});
}catch{setSW("none")}
}
