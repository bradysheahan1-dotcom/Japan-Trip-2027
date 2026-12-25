"use strict";
{
const T=window.TRIP, $=s=>document.querySelector(s), main=$("#main");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt()+";");
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem("jt-"+k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem("jt-"+k,JSON.stringify(v));return true}catch{return false}};
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const dt=s=>{const[y,m,d]=s.split("-");return new Date(+y,m-1,+d)};
const fmt=(s,o)=>dt(s).toLocaleDateString("en-US",o||{weekday:"short",month:"short",day:"numeric"});
const place=id=>all().find(p=>p.id===id);

/* ---- money: every yen price also shows dollars, every dollar price also shows yen ---- */
let rate=load("rate",null);
if(!rate||!(rate.yen>0)||(!rate.manual&&rate.date<T.rate.date))rate={...T.rate};
const yen=n=>"¥"+Math.round(n).toLocaleString("en-US");
const usd=n=>"$"+(Math.abs(n)<10&&n%1?n.toFixed(2):Math.round(n).toLocaleString("en-US"));
const num=s=>+String(s).replace(/,/g,"");
const clock=t=>t.replace(/\b(\d{1,2}):(\d\d)\b(?!\s*[ap]m)/g,(m,h,n)=>+h>23?m:(+h%12||12)+(n==="00"?"":":"+n)+(+h<12?" am":" pm"));
const both=t=>clock(esc(t)).replace(/(C?)([¥$])([\d,]*\d)(?:–[¥$]?([\d,]*\d))?/g,(m,ca,c,a,b)=>{
  if(ca)return m;
  const f=c==="¥"?x=>usd(num(x)/rate.yen):x=>yen(Math.round(num(x)*rate.yen/100)*100);
  return m+' <span class="usd">('+f(a)+(b?"–"+f(b):"")+")</span>"});
async function getRate(){
  if(rate.manual)return;
  try{
    const r=await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=JPY");
    if(!r.ok)return;const j=await r.json(),y=+(j.rates?.JPY??j.rate);
    if(y>50&&y<400){const was=rate.yen;rate={yen:y,date:j.date||iso(new Date()),live:true};save("rate",rate);if(was!==y&&!typing()&&!["info","speak"].includes(view))draw(true)}
  }catch{}
}
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"");

/* ---- weather: next 16 days, kept for offline ---- */
let wx=load("wx",{});
const SKY=c=>c<1?"Clear":c<3?"Partly cloudy":c<4?"Cloudy":c<50?"Fog":c<60?"Drizzle":c<70?"Rain":c<80?"Snow":c<85?"Showers":c<90?"Snow":"Thunderstorms";
const sky=x=>{const w=wx.days?.[x.city]?.[x.d];return w?`${SKY(w[0])}, ${Math.round(w[1])}°/${Math.round(w[2])}°F${w[3]>=20?`, ${w[3]}% chance of rain`:""}`:""};
async function getWeather(){
  const soon=new Date();soon.setDate(soon.getDate()+15);
  if(iso(soon)<T.start||today()>T.end||Date.now()-(wx.at||0)<108e5)return;
  const days={...wx.days},r=await Promise.allSettled(Object.entries(T.cities).filter(([,c])=>c.geo).map(async([k,c])=>{
    const q=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.geo[0]}&longitude=${c.geo[1]}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&timezone=Asia%2FTokyo&forecast_days=16`);
    if(!q.ok)throw 0;const d=(await q.json()).daily,o={};
    d.time.forEach((t,i)=>{const v=[d.weather_code[i],d.temperature_2m_max[i],d.temperature_2m_min[i],d.precipitation_probability_max[i]].map(n=>n==null?null:+n);if(v[0]!==null&&v[1]!==null&&v[2]!==null)o[t]=v});days[k]=o}));
  if(r.some(x=>x.status==="fulfilled")){wx={at:Date.now(),days};save("wx",wx);if(!typing()&&["today","dates"].includes(view))draw(true)}
}

/* ---- shared pieces ---- */
const maps=p=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.addr?p.ja+" "+p.addr:p.ja||p.name+" "+(p.area||"")+" "+T.cities[p.city].en);
const go=p=>"https://www.google.com/maps/dir/?api=1&travelmode=transit&destination="+encodeURIComponent(p.ja+" "+(p.addr||""));
const booked=p=>!!hb[p.id]?.booked;
const tag=p=>p.type!=="stay"?"":p.alt?' <span class="tag">Backup</span>':booked(p)?' <span class="tag good">Booked</span>':' <span class="tag bad">Not booked</span>';
const item=(p,d)=>`<details class="place"><summary><span><b>${esc(p.name)}</b>${tag(p)}<small>${[p.area&&esc(p.area),p.price&&both(p.price)].filter(Boolean).join(" · ")||(p.mine?esc:both)(p.note)}</small></span></summary>
<div class="more"><p>${(p.mine?esc:both)(p.note||"")}</p>${p.addr?`<p class="dim" lang="ja">${esc(p.addr)}</p>`:""}<div class="row"><a class="btn" target="_blank" rel="noopener" href="${esc(maps(p))}">Map</a>${p.ja?`<button data-show="${p.id}">Show in Japanese</button>`:""}${p.tel?`<a class="btn" href="tel:${p.tel}">Call</a>`:""}${p.url?`<a class="btn" target="_blank" rel="noopener" href="${esc(p.url)}">Website</a>`:""}</div>
<div class="row add">${typeof d==="string"&&plan[d]?.includes(p.id)?`<button data-unplan="${p.id}" data-on="${d}">Take off this day</button>`:p.type==="stay"?"":`<select data-plan="${p.id}" aria-label="Add ${esc(p.name)} to a day"><option value="">Add to a day…</option>${T.days.filter(x=>x.city!=="travel").map(x=>`<option value="${x.d}" ${stopsOn(x).includes(p.id)?"disabled":""}>${fmt(x.d)}, ${T.cities[x.city].en}</option>`).join("")}</select>`}${p.mine?`<button data-drop="${p.id}">Delete</button>`:""}</div></div></details>`;
const KINDS={see:"Things to do",eat:"Food",night:"Bars and clubs",nintendo:"Nintendo",car:"Cars",stay:"Hotels"};
const all=()=>T.places.concat(mine);
const stopsOn=x=>[...x.at,...(plan[x.d]||[])];
const inCity=(c,k)=>all().filter(p=>p.city===c&&(!k||p.type===k));
// the stops of the trip, in order: Tokyo appears twice
const stops=[];T.days.forEach(d=>{const l=stops[stops.length-1];if(l&&l.city===d.city)l.days.push(d);else stops.push({city:d.city,days:[d]})});
const md=d=>fmt(d,{month:"short",day:"numeric"});
// a stay runs from the day you arrive to the day you leave, like the hotel dates
const nights=s=>s.city==="travel"?0:s.days.filter(d=>d.d<T.end).length;
const span=s=>{const nx=stops[stops.indexOf(s)+1],e=nx&&s.city!=="travel"?nx.days[0].d:s.days[s.days.length-1].d;return md(s.days[0].d)+" to "+md(e)+(nights(s)?`, ${nights(s)} ${nights(s)===1?"night":"nights"}`:"")};
// x.after = [heading, steps] for the part of a day in another time zone. The Now marker follows the phone's clock.
const steps=x=>{const d=new Date(),now=today()===x.d?d.getHours()*60+d.getMinutes():-1,late=now>=0&&now<300,m=t=>{const[a,b]=t.split(":");return a*60+ +b},home=d.getTimezoneOffset()!==-540;
  const list=(a,on)=>{let cur=-1;if(on&&now>=0)a.forEach((s,i)=>{if(late||m(s[0])<=now)cur=i});return `<ol class="steps" style="--c:${T.cities[x.city].color}">${a.map((s,i)=>`<li class="${i===cur?"cur":""}"><time>${clock(s[0])}</time><span>${both(s[1])}${i===cur?' <span class="tag">Now</span>':""}</span></li>`).join("")}</ol>`};
  return `${list(x.steps,!x.after||!home)}${x.after?`<h3>${esc(x.after[0])}</h3>${list(x.after[1],home)}`:""}${x.rain?`<p class="dim"><b>If it rains:</b> ${both(x.rain)}</p>`:""}`};
const row=x=>`<button class="day ${x.d===today()?"now":""}" style="--c:${T.cities[x.city].color}" data-open="${x.d}"><span><small>${fmt(x.d,{weekday:"short"})}</small><b>${dt(x.d).getDate()}</b></span><span><b class="t">${esc(x.t)}</b><small>${x.book?"Needs a booking: "+esc(x.book)+"<br>":""}${x.d===T.end?"":"Night: "}${both(x.night)}</small>${sky(x)?`<small>${sky(x)}</small>`:""}</span></button>`;
const NEAR=[["7-Eleven","セブンイレブン"],["ATM","セブン銀行 ATM"],["Train station","駅"],["Toilets","公衆トイレ"],["Ramen","ラーメン"],["Open late food","居酒屋 深夜営業"],["Pharmacy","薬局"],["Police box","交番"]];
const near=()=>`<h2>Near me now</h2><div class="chips wrap">${NEAR.map(([n,q])=>`<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}">${n}</a>`).join("")}</div>`;
const due=()=>[...T.book].filter(b=>!done[b.id]).sort((a,b)=>a.by<b.by?-1:1);
const by=b=>(b.by<today()&&!done[b.id]?"Was due ":"By ")+fmt(b.by)+(b.note?". "+b.note:"");
const share=s=>s.split&&s.split!=="me"?s.yen/2:s.yen;
const tint=c=>document.documentElement.style.setProperty("--c",T.cities[c].color);
const check=(id,t,sub)=>`<label class="check"><input type="checkbox" id="${id}" data-check="${id}" ${done[id]?"checked":""}><span><b>${both(t)}</b>${sub?`<span class="dim">${both(sub)}</span>`:""}</span></label>`;
let done=load("done",{}), spend=load("spend",[]), hb=load("hotels",{}), mine=load("mine",[]), plan=load("plan",{}), dnote=load("dnote",{}), budget=load("budget",0)||T.budget, day=null;
// a night out counts as the same day until 5 in the morning
const today=()=>iso(new Date(Date.now()-18e6));
const cats=["Food","Drinks and clubs","Trains","Hotels","Tickets","Shopping","Other"];

const saver=()=>{const got=T.save.filter(x=>done[x[0]]).reduce((a,x)=>a+x[2],0),easy=T.save.filter(x=>x[3]==="easy").reduce((a,x)=>a+x[2],0);
  const li=k=>T.save.filter(x=>x[3]===k).map(x=>`<div class="due">${check(x[0],x[1],"")}<div class="how"><b>About ${both(yen(x[2]))} each</b><br>${both(x[4])}${x[5]?` <a target="_blank" rel="noopener" href="${esc(x[5])}">More</a>`:""}</div></div>`).join("");
  return `<details id="saver" ${saveOpen?"open":""}><summary>Ways to save, about ${both(yen(easy))} each</summary><p class="dim">Tick the ones you will do. These are estimates per person.</p><p><b id="saved">${got?"Your picks save about "+both(yen(got))+" each":"Nothing picked yet"}</b></p><h3>Easy wins</h3>${li("easy")}<h3>Bigger choices</h3>${li("big")}<p class="dim">Do not cut damage cover on the GT-R or free cancellation on hotels.</p></details>`};
let saveOpen=false;

/* ---- first-time help: put it on the phone, then where things are ---- */
const installed=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
let ask=null,seen=load("seen",{});
const start=()=>{
  if(!installed()&&!seen.install)return `<section class="hello"><h2>Put this app on your phone</h2>${/iPhone|iPad|iPod/.test(navigator.userAgent)?
    `<ol><li>Tap <b>Share</b> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg> in Safari. If you do not see it, tap the three dots first.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. Then open <b>Japan trip</b> from your home screen.</li></ol>`:
    ask?'<p>It gets its own icon and works without internet.</p><p><button id="install" class="main">Install</button></p>':
    '<ol><li>Tap the <b>three dots</b> at the top of Chrome.</li><li>Tap <b>Add to Home screen</b>, then <b>Install</b>.</li><li>Open <b>Japan trip</b> from your home screen.</li></ol>'}<button data-seen="install">Not now</button></section>`;
  return seen.hello?"":`<section class="hello"><h2>Start here</h2>${guide}<button data-seen="hello" class="main">Got it</button></section>`};
const guide=`<ul class="guide"><li><b>Today</b> what we are doing, and the way back to the hotel</li><li><b>Dates</b> the whole trip, day by day</li><li><b>Cities</b> food, bars and things to do where you are</li><li><b>Hotels</b> where we sleep</li><li><b>Money</b> what yen costs in dollars</li><li><b>Speak</b> talk and it says it in Japanese</li><li><b>Help</b> emergency numbers and tips</li></ul><p>Tap the names at the bottom to move around. Tap anything with a <b>+</b> to open it.</p>`;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();ask=e;if(view==="today"&&!typing())draw(true)});

/* ---- views ---- */
const V={
today(){
  const now=today(), inTrip=now>=T.start&&now<=T.end;
  day=day||(inTrip?now:T.start);
  let i=T.days.findIndex(x=>x.d===day);if(i<0)i=0;
  const x=T.days[i],c=T.cities[x.city],pv=T.days[i-1],nx=T.days[i+1],left=Math.round((dt(T.fly)-dt(now))/864e5);
  tint(x.city);const at=stopsOn(x),bed=x.at.map(place).find(p=>p?.type==="stay");
  const list=due(),hr=new Date().getHours();
  const top=now<T.start&&day===T.start?`<h2>${left} days until you fly</h2>${list.length?"<p>Next to book</p>"+list.slice(0,3).map(b=>check(b.id,b.what,by(b))).join(""):"<p>Everything on the list is booked.</p>"}<p><a class="btn" href="#book">All bookings and reminders</a></p><h2>The night before</h2>`:"";
  return start()+top+`<section class="sign"><div class="top"><div class="ja" lang="ja">${c.ja}</div><div class="en">${c.en}</div><div class="when">${fmt(x.d,{weekday:"long",month:"long",day:"numeric"})}${x.d===now?", today":""}</div></div><div class="band"><i></i></div>
<div class="ends"><button data-day="${pv?.d||""}" ${pv?"":"disabled"}>‹ ${pv?fmt(pv.d):"Start"}</button><button data-day="${nx?.d||""}" ${nx?"":"disabled"}>${nx?fmt(nx.d):"End"} ›</button></div></section>
<h2>${esc(x.t)}</h2>${steps(x)}
<div class="plan">${x.book?`<div><b>Ticket</b><span>${esc(x.book)} <span class="dim">must be booked ahead</span></span></div>`:""}${sky(x)?`<div><b>Sky</b><span>${sky(x)}</span></div>`:""}${bed?`<div><b>Sleep</b><span>${esc(bed.name)}${hb[bed.id]?.ref?`<br><span class="dim">Booking ${esc(hb[bed.id].ref)}</span>`:""}</span></div>`:""}</div>
${day===now&&inTrip&&(hr>=21||hr<5)?`<p class="late">Last trains leave around midnight. First ones start around 5 am.</p>`:""}
<div class="quick">${bed?`<a class="btn main" target="_blank" rel="noopener" href="${esc(go(bed))}">Take me to the hotel</a>`:""}${x.city!=="travel"?`${inCity(x.city,"night").length?`<a class="btn" href="#${x.city}-night">Bars and clubs</a>`:""}<a class="btn" href="#${x.city}">More in ${c.en}</a>`:""}</div>
${inTrip&&day!==now?'<button data-day="'+now+'">Back to today</button>':""}
${at.length?"<h2>Places for this day</h2>"+at.map(place).filter(Boolean).map(p=>item(p,x.d)).join(""):""}
<h2>Notes for this day</h2><textarea rows="3" data-dnote="${x.d}" id="dnote" aria-label="Notes for this day" placeholder="Ticket numbers, meeting times, ideas">${esc(dnote[x.d])}</textarea>
${inTrip?near()+`<p class="dim">Back home it is ${new Date().toLocaleString("en-US",{timeZone:"America/New_York",weekday:"long",hour:"numeric",minute:"2-digit"})}.</p>`:""}${sky(x)?'<p class="dim">Weather from Open-Meteo.com</p>':""}`},
book(){
  const l=[...T.book].sort((a,b)=>!!done[a.id]-!!done[b.id]||(a.by<b.by?-1:1)),n=l.filter(b=>done[b.id]).length;
  const g=b=>{const e=dt(b.by);e.setDate(e.getDate()+1);return "https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent("Japan: "+b.what)+"&dates="+b.by.replace(/-/g,"")+"/"+iso(e).replace(/-/g,"")+"&details="+encodeURIComponent(b.note)};
  return `<a class="back" href="#today">‹ Today</a><h2>Bookings</h2><div class="big">${n} of ${l.length} done</div><div class="bar"><i style="width:${n/l.length*100}%"></i></div>
<p>Put every deadline in your phone’s calendar so it reminds you.</p><p><a class="btn" href="deadlines.ics" target="_blank">Add all to my calendar</a></p>
${l.map(b=>`<div class="due">${check(b.id,b.what,by(b))}${done[b.id]?"":`<a class="dim" target="_blank" rel="noopener" href="${esc(g(b))}">Add just this to Google Calendar</a>`}</div>`).join("")}`},
dates(){
  const first=dt(T.start);first.setDate(first.getDate()-first.getDay());
  let h="";
  for(let w=new Date(first);iso(w)<=T.end;w.setDate(w.getDate()+7)){
    const wk=[...Array(7)].map((_,i)=>{const d=new Date(w);d.setDate(d.getDate()+i);return iso(d)}).map(d=>({d,x:T.days.find(x=>x.d===d)}));
    h+=`<div class="week">${wk.map(({d,x},i)=>x?`<button style="grid-column:${i+1}" class="${d===today()?"now":""}" data-open="${d}" aria-label="${fmt(d,{weekday:"long",month:"long",day:"numeric"})}, ${T.cities[x.city].en}: ${esc(x.t)}${x.book?", needs a booking":""}"><span>${d===T.start||d.endsWith("-01")?`<small>${fmt(d,{month:"short"})}</small>`:""}${dt(d).getDate()}</span>${x.book?"<i></i>":""}</button>`:`<span style="grid-column:${i+1}" class="off">${dt(d).getDate()}</span>`).join("")}`;
    for(let i=0;i<7;){const x=wk[i].x;if(!x){i++;continue}let n=1;while(wk[i+n]?.x?.city===x.city)n++;h+=`<span class="run" style="grid-column:${i+1}/span ${n};background:${T.cities[x.city].color}">${x.city==="travel"?"Travel":T.cities[x.city].en}</span>`;i+=n}
    h+="</div>"}
  return `<h2>May and June 2027</h2><div class="week names">${"SMTWTFS".split("").map(x=>`<span>${x}</span>`).join("")}</div>${h}<p class="dim">Tap a date to open it. The color is where you sleep that night. <i class="dot"></i> means it needs a ticket.</p>
<h2>Key dates</h2><table><tbody>${[["Flight out",T.fly,"12:20"],["Land in Tokyo","2027-05-28","14:30"],["GT-R drive","2027-06-02"],["Fuji race weekend","2027-06-04"],["Nintendo Museum","2027-06-07"],["Hot spring inn","2027-06-08"],["Universal Studios","2027-06-10"],["Coffin hotel","2027-06-18"],["Flight home",T.end,"10:55"]].map(([n,d,h])=>`<tr><td>${n}</td><td><b>${fmt(d)}</b>${h?", "+clock(h):""}</td></tr>`).join("")}</tbody></table>
<details><summary>Booking deadlines before you go (${due().length} left)</summary>${due().map(b=>check(b.id,b.what,by(b))).join("")}<p><a class="btn" href="#book">Add them to my calendar</a></p></details>
<h2>Every day</h2><p class="dim">Tap a day for the full plan. Times are suggestions, so go by your tickets.</p><p><button id="allopen">Open all days</button></p>`+
  stops.map(s=>`<h2>${T.cities[s.city].en} <span class="dim">${span(s)}</span></h2>${s.days.map(x=>`<details class="full" style="--c:${T.cities[x.city].color}" ${x.d===today()?"open":""}><summary><span class="num"><small>${fmt(x.d,{weekday:"short"})}</small><b>${dt(x.d).getDate()}</b></span><span><b class="t">${esc(x.t)}</b><small>${x.book?"Needs a booking: "+esc(x.book)+"<br>":""}${x.d===T.end?"":"Night: "}${both(x.night)}</small>${sky(x)?`<small>${sky(x)}</small>`:""}</span></summary>${steps(x)}${dnote[x.d]?`<p><b>Our notes:</b> ${esc(dnote[x.d])}</p>`:""}<p><button data-open="${x.d}">Open this day with maps</button></p></details>`).join("")}`).join("")},
cities(){
  const now=today(),seen=new Set();
  return `<h2>Where are you?</h2><input id="find" type="search" placeholder="Search bars, food, sights, hotels" aria-label="Search all places" autocomplete="off"><div id="found"></div><div id="line" class="line">${stops.filter(s=>s.city!=="travel").map(s=>{const c=T.cities[s.city],here=s.days.some(d=>d.d===now);const back=seen.has(s.city);seen.add(s.city);
  return `<a href="#${s.city}" style="--c:${c.color}" class="${here?"here":""}"><i></i><span><b>${c.en}</b> <span lang="ja">${c.ja}</span>${here?' <span class="tag">You are here</span>':""}<small>${span(s)}. ${back?"Second stay, for shopping and a last night out":esc(c.about)}</small></span></a>`}).join("")}</div>${near()}`},
city(c){
  const C=T.cities[c],ds=T.days.filter(d=>d.city===c),stay=stops.filter(s=>s.city===c);tint(c);
  return `<a class="back" href="#cities">‹ All cities</a><section class="sign"><div class="top"><div class="ja" lang="ja">${C.ja}</div><div class="en">${C.en}</div><div class="when">${stay.map(span).join(", then ")}</div></div><div class="band"><i></i></div></section>
<div class="tiles">${Object.entries(KINDS).map(([k,n])=>{const m=inCity(c,k).length;return m?`<a href="#${c}-${k}"><b>${n}</b><span>${m}</span></a>`:""}).join("")}</div>
<h2>Our days here</h2>${ds.map(row).join("")}
<h2>Add your own place</h2><form class="spend" id="own" data-city="${c}"><input id="on" class="wide" placeholder="Name" aria-label="Name" maxlength="80" required autocomplete="off"><select id="ot" class="wide" aria-label="Type">${Object.entries(KINDS).filter(([k])=>k!=="stay").map(([k,n])=>`<option value="${k}">${n}</option>`).join("")}</select><input id="oo" class="wide" placeholder="Note (optional)" aria-label="Note" maxlength="300" autocomplete="off"><input id="oj" class="wide" placeholder="Name in Japanese, for drivers (optional)" aria-label="Name in Japanese" maxlength="80" autocomplete="off"><button class="main wide">Add place</button></form>`},
kind(c,k){
  const list=inCity(c,k);tint(c);const areas=k==="night"&&list.length>4?[...new Set(list.map(p=>p.area))]:null;
  return `<a class="back" href="#${c}">‹ ${T.cities[c].en}</a><h2>${KINDS[k]} in ${T.cities[c].en}</h2><div class="chips">${Object.entries(KINDS).filter(([x])=>inCity(c,x).length).map(([x,n])=>`<a class="btn" href="#${c}-${x}" ${x===k?'aria-current="true"':""}>${n}</a>`).join("")}</div>`+
  (areas?areas.map(a=>`<h3 class="area">${esc(a)}</h3>`+list.filter(p=>p.area===a).map(p=>item(p)).join("")).join(""):list.map(p=>item(p)).join(""))+
  (k==="night"?'<p class="dim">Trains stop around midnight and restart around 5 am. Never follow someone who approaches you on the street.</p>':"")},
hotels(){
  const st=T.places.filter(p=>p.in).sort((a,b)=>a.in<b.in?-1:1),alt=T.places.filter(p=>p.alt),n=p=>Math.round((dt(p.out)-dt(p.in))/864e5),sum=st.reduce((t,p)=>t+(hb[p.id]?.paid||p.yen*n(p)),0),ok=st.filter(booked).length;
  const soon=st.filter(p=>booked(p)&&hb[p.id].free>=today()).sort((a,b)=>hb[a.id].free<hb[b.id].free?-1:1)[0];
  return `<h2>Hotels</h2><div class="big">${ok} of ${st.length} booked</div><div class="bar"><i style="width:${ok/st.length*100}%"></i></div><p>About ${both(yen(sum))} for two, or ${both(yen(sum/2))} each. These are estimates until you book.</p>${soon?`<p><b>Next free-cancel deadline: ${fmt(hb[soon.id].free)}</b>, ${esc(soon.name)}</p>`:""}
<p class="dim">Choose “free cancellation” and “pay at the hotel” when you can. The cheapest rate is often non-refundable.</p>`+
  st.map(p=>{const h=hb[p.id]||{},c=T.cities[p.city];return `<section class="hotel" style="--c:${c.color}"><div class="dim">${fmt(p.in)} to ${fmt(p.out)}, ${n(p)} ${n(p)===1?"night":"nights"}, ${c.en}</div><h3>${esc(p.name)}</h3><p>${p.special?`<span class="tag">${p.special}</span>`:""}${tag(p)}</p><p><b>${both(p.price)}</b></p>
<div class="row"><a class="btn" target="_blank" rel="noopener" href="${esc(maps(p))}">Map</a><button data-show="${p.id}">Show in Japanese</button><a class="btn" target="_blank" rel="noopener" href="${esc(p.url)}">Website</a></div>
<details ${openH===p.id?"open":""} data-h="${p.id}"><summary>Details and my booking</summary><p>${both(p.note)}</p><p><b>Cancelling:</b> ${both(p.cancel)}</p>
<label class="check"><input type="checkbox" data-hb="booked" data-id="${p.id}" id="hb-${p.id}" ${h.booked?"checked":""}><span><b>We booked this</b></span></label>
<label class="field">Free to cancel until<input type="date" data-hb="free" data-id="${p.id}" id="hf-${p.id}" value="${esc(h.free)}"></label>
<label class="field">Real total for the stay, in yen<input data-hb="paid" data-id="${p.id}" id="hp-${p.id}" inputmode="numeric" autocomplete="off" placeholder="Estimate ${yen(p.yen*n(p))}" value="${h.paid?h.paid.toLocaleString("en-US"):""}"></label>
<label class="field">Booking number<input data-hb="ref" data-id="${p.id}" id="hr-${p.id}" autocomplete="off" value="${esc(h.ref)}"></label><p class="dim">Saved on this phone only. It is never uploaded.</p></details></section>`}).join("")+
  `<h2>Backups</h2>${alt.map(p=>item(p)).join("")}`},
money(){
  const tot=spend.reduce((a,s)=>a+share(s),0),pc=Math.min(100,tot/budget*100),sums={};spend.forEach(s=>{if(!s.settle)sums[s.cat]=(sums[s.cat]||0)+share(s)});
  const owe=Math.round(spend.reduce((a,s)=>a+(s.settle||(s.split==="both"?s.yen/2:s.split==="friend"?-s.yen/2:0)),0)),now=today(),leftDays=now>=T.start&&now<=T.end?Math.round((dt(T.end)-dt(now))/864e5)+1:0;
  const v=load("conv","1000");
  return `<h2>Yen and dollars</h2><div class="conv"><label for="cy">¥<input id="cy" inputmode="decimal" autocomplete="off" value="${esc(v)}" aria-label="Yen"></label><label for="cd">$<input id="cd" inputmode="decimal" autocomplete="off" value="${num(v)?(num(v)/rate.yen).toFixed(2):""}" aria-label="US dollars"></label>
<div class="dim">$1 = ¥${rate.yen.toFixed(2)}, ${rate.manual?"set by you":(rate.live?"rate from ":"saved rate from ")+fmt(rate.date,{month:"short",day:"numeric",year:"numeric"})}. ${rate.manual?"":"Updates when you are online. "}Your card’s rate will differ a little.</div>
<div><button id="setrate">${rate.manual?"Use the live rate":"Set my own rate"}</button></div></div>
<table><tbody>${[100,500,1000,3000,5000,10000,20000].map(n=>`<tr><td>${yen(n)}</td><td>${usd(n/rate.yen)}</td></tr>`).join("")}</tbody></table>
${saver()}
<h2>My spending</h2><div class="big">${yen(tot)} <span class="usd" style="font-size:20px">(${usd(tot/rate.yen)})</span></div><div class="bar"><i style="width:${pc}%"></i></div><p class="dim">${tot>budget?both(yen(tot-budget)+" over"):both(yen(budget-tot)+" left")} from a budget of ${both(yen(budget))} each.${leftDays&&budget>tot?` That is about ${both(yen((budget-tot)/leftDays))} a day, hotels included.`:""} Saved on this phone only.</p><p><button id="setbudget">Change budget</button></p>
${owe?`<div class="owe"><span><b>${owe>0?"Your friend owes you":"You owe your friend"} ${both(yen(Math.abs(owe)))}</b></span><button id="settle">We settled up</button></div>`:""}
<form class="spend" id="spend"><input id="sy" inputmode="numeric" placeholder="Yen" aria-label="Amount in yen, the full bill" autocomplete="off" required><select id="sc" aria-label="Type">${cats.map(c=>`<option>${c}</option>`).join("")}</select><select id="sp" class="wide" aria-label="Who paid"><option value="me">Just for me</option><option value="both">I paid for both of us</option><option value="friend">My friend paid for both of us</option></select><input id="sn" class="wide" placeholder="What was it? (optional)" aria-label="Note" autocomplete="off" maxlength="80"><button class="main wide">Add</button></form>
${spend.length?`<table><tbody>${Object.entries(sums).sort((a,b)=>b[1]-a[1]).map(([c,n])=>`<tr><td><b>${esc(c)}</b></td><td>${both(yen(n))}</td></tr>`).join("")}</tbody></table><h2>Entries</h2>${[...spend].reverse().map(s=>`<div class="call"><span>${esc(s.note||s.cat)}<br><span class="dim">${fmt(s.date)}${s.settle?"":", "+both(yen(s.yen))}${s.split==="both"?", you paid for both":s.split==="friend"?", friend paid for both":""}</span></span><button data-del="${s.id}">Remove</button></div>`).join("")}<p><button id="copy">Copy list as a backup</button></p>`:""}`},
speak(){
  return `<h2>Talk and translate</h2><div id="trbox">${trBox()}</div><h2>Greetings and phrases</h2><p class="dim">${canTalk?"Tap Hear it to listen. ":""}Tap the words to show them full screen. In the sound guide, say every part evenly.</p>`+
  [...new Set(T.phrases.map(p=>p[3]))].map((g,n)=>`<details ${n<2?"open":""}><summary>${g}</summary>${T.phrases.map((p,i)=>p[3]!==g?"":`<div class="say"><button class="phrase" data-phrase="${i}"><b>${esc(p[0])}</b><span lang="ja">${p[1]}</span><span class="rom">${p[2]}</span>${p[4]?`<small>Sounds like: ${p[4]}</small>`:""}${p[5]?`<small>${p[5]}</small>`:""}</button>${canTalk&&!p[1].startsWith("＿")?`<button data-hear="${i}" aria-label="Hear ${esc(p[0])}">Hear it</button>`:""}</div>`).join("")}</details>`).join("")+
  `${canTalk?'<p class="dim">No sound? Turn up the volume. Your phone may also need its Japanese voice downloaded, so test this before you fly.</p>':""}`},
info(){
  return `<h2>How to use this app</h2><details><summary>What each tab does</summary>${guide}</details><h2>Emergency</h2>${T.help.map(h=>`<div class="call"><span><b>${h[0]}</b>${h[2]?`<br><span class="dim">${h[2]}</span>`:""}</span><a class="btn" href="tel:${h[1]}">${h[1]}</a></div>`).join("")}
<p><a class="btn" href="#speak">Japanese greetings and phrases</a></p>
<h2>Good to know</h2>${T.tips.map(t=>`<details><summary>${t[0]}</summary><ul>${t[1].map(x=>`<li>${both(x)}</li>`).join("")}</ul></details>`).join("")}
<p><a class="btn" href="#book">Bookings and reminders</a></p>
<h2>Pack</h2>${T.pack.map(p=>check(p[0],p[1])).join("")}
<h2>My notes</h2><textarea id="notes" rows="5" aria-label="My notes" placeholder="Saved on this phone only">${esc(load("notes",""))}</textarea>
<h2>Share and back up</h2><p>Send your hotel bookings, finished bookings, added places and day notes to your friend. They load it with one tap.</p><div class="row"><button id="send" class="main">Send to my friend</button><button id="backup">Back up this phone</button></div><p class="dim">The code holds your booking numbers, so only send it to each other. A backup also has your spending and private notes. Keep it in an email to yourself.</p><h3>Got a message from your friend?</h3><p>Copy the whole message, then tap this. If your phone asks, tap <b>Paste</b>.</p><p><button id="pasteload" class="main">Load the message I copied</button></p><p id="codemsg" role="status"></p><details><summary>Or paste it in by hand</summary><textarea id="code" rows="3" aria-label="Code from a phone" placeholder="Paste the message here" autocomplete="off"></textarea><p><button id="loadcode">Load it</button></p></details>
<h2>This app</h2><p id="sw">${swText()}</p><p class="dim">Version ${esc(T.version)}, plan updated ${fmt(T.updated,{month:"short",day:"numeric",year:"numeric"})}.</p>
<details><summary>Put it on your home screen</summary><ul><li><b>Pixel:</b> open the link in Chrome, tap the three dots, then “Add to home screen” or “Install app”.</li><li><b>iPhone:</b> open the link in Safari, tap Share, then “Add to Home Screen”. Leave “Open as Web App” on.</li><li>Open it once from the new icon while online. Then test it in airplane mode.</li></ul></details>`}
};
const state={sw:"wait"};
const swText=()=>state.sw==="ready"?"Saved on this phone. It works without internet.":state.sw==="none"?"This copy needs internet. The version you install from its own link works offline.":"Saving for offline use…";
let view="today",openH=null;
function draw(keep){
  const y=scrollY,h=location.hash.slice(1),[c,k]=h.split("-");let html;
  if(T.cities[c]&&c!=="travel"){view="cities";html=k&&KINDS[k]&&inCity(c,k).length?V.kind(c,k):V.city(c)}
  else{view=["dates","cities","hotels","money","speak","info","book"].includes(h)?h:"today";html=V[view]()}
  main.innerHTML=html;
  document.querySelectorAll("nav a").forEach(a=>a.hash==="#"+(view==="book"?"today":view)?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  scrollTo(0,keep?y:0)}
const canTalk="speechSynthesis" in window;
function talk(t,lang="ja-JP"){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=lang;u.rate=.85;const v=speechSynthesis.getVoices().find(v=>v.lang.slice(0,2).toLowerCase()===lang.slice(0,2));if(v)u.voice=v;speechSynthesis.speak(u)}catch{}}
function showCard(html,say,lang){$("#cardbody").innerHTML=html+(canTalk?'<p><button id="talk">Play out loud</button></p>':"");if(canTalk)$("#talk").onclick=()=>talk(say,lang);$("#card").showModal();navigator.wakeLock?.request("screen").then(l=>$("#card").addEventListener("close",()=>l.release(),{once:true})).catch(()=>{})}

/* ---- live translator: needs internet; text goes to MyMemory, a free service ---- */
const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent), canHear=!!Rec&&!apple; // broken in iPhone home screen apps
let tr={from:"en",text:"",out:""}, rec=null, trNo=0, trWait=0;
const same=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const gLink=()=>`https://translate.google.com/?sl=${tr.from}&tl=${tr.from==="en"?"ja":"en"}&op=translate&text=${encodeURIComponent(tr.text)}`;
const trBox=()=>{const en=tr.from==="en";return `<div class="pair"><button data-from="en" aria-pressed="${en}">I speak English</button><button data-from="ja" aria-pressed="${!en}">They speak Japanese</button></div>
${canHear?`<button id="mic" class="main">${en?"Tap and speak English":"タップして話してください (tap, then they talk)"}</button>`:`<p class="dim">Tap the box, then the microphone on your keyboard${en?" and talk":". Switch the keyboard to Japanese first"}. It translates when you stop.</p>`}
<textarea id="trin" rows="2" maxlength="450" aria-label="Words to translate" placeholder="${en?"Or type in English":"日本語"}" lang="${tr.from}">${esc(tr.text)}</textarea><button id="trgo" ${canHear?"":'class="main"'}>Translate</button>
<p id="trmsg" role="status"></p><div id="trout">${trOut()}</div><p class="dim">Needs internet. Your words go to MyMemory, a free translation service, so leave out private details. It can make mistakes.</p>`};
const trOut=()=>tr.out?`<div class="result"><div lang="${tr.from==="en"?"ja":"en"}">${esc(tr.out)}</div><div class="row">${canTalk?'<button data-tr="say">Hear it again</button>':""}<button data-tr="show">Show full screen</button><a class="btn" target="_blank" rel="noopener" href="${esc(gLink())}">Check in Google</a></div></div>`:"";
const trSay=()=>canTalk&&tr.out&&talk(tr.out,tr.from==="en"?"ja-JP":"en-US");
const trMsg=t=>{const e=$("#trmsg");if(e)e.innerHTML=t};
async function translate(text){
  clearTimeout(trWait);text=text.trim();if(!text)return;const from=tr.from,no=++trNo;tr.text=text;tr.out="";$("#trout").innerHTML="";trMsg("Translating…");
  const p=from==="en"&&T.phrases.find(p=>same(p[0])===same(text)&&!p[1].startsWith("＿"));let out=p?p[1]:"",full=false;
  if(!out)try{
    const ask=()=>fetch("https://api.mymemory.translated.net/get?q="+encodeURIComponent(text)+"&langpair="+(from==="en"?"en|ja":"ja|en"),{signal:AbortSignal.timeout?.(12000)});
    let r=await ask();if(r.status===429){await new Promise(f=>setTimeout(f,1500));r=await ask()}
    const j=await r.json();full=r.status===429||+j.responseStatus===429;if(r.ok&&+j.responseStatus===200&&!j.quotaFinished)out=new DOMParser().parseFromString(String(j.responseData?.translatedText||""),"text/html").body.textContent.trim();
  }catch{}
  if(no!==trNo||from!==tr.from)return;
  tr.out=out;const o=$("#trout");if(!o)return;
  o.innerHTML=trOut();
  trMsg(out?"":`${navigator.onLine?full?"The free translation service has hit its limit for today.":"The free translation service did not answer.":"You are offline. Google Translate still works if you saved Japanese in it."}<a class="btn main wide" target="_blank" rel="noopener" href="${esc(gLink())}">Open in Google Translate</a><span class="dim">Your words are already filled in.</span>`);
  trSay()}
function listen(){
  // Some phones never report that listening ended, so a tap on stop and a timer both end it here.
  if(rec){const r=rec;r.stopped=true;try{r.stop()}catch{}setTimeout(()=>r.finish(),1200);$("#mic").textContent="Stopping…";return}
  const m=$("#mic"),label=m.textContent;if(canTalk)speechSynthesis.cancel();
  let heard="",err="",timer=0;const r=rec=new Rec();r.lang=tr.from==="en"?"en-US":"ja-JP";r.interimResults=true;r.continuous=false;
  const wait=ms=>{clearTimeout(timer);timer=setTimeout(()=>r.finish(),ms)};
  m.textContent="Listening… tap to stop";m.classList.add("live");trMsg("");
  r.onstart=()=>wait(10000);
  r.onresult=e=>{if(rec!==r)return;heard=[...e.results].map(x=>x[0].transcript).join(" ");const i=$("#trin");if(i)i.value=heard;wait(4000)};
  r.onerror=e=>{err=e.error};
  r.finish=()=>{clearTimeout(timer);if(rec!==r)return;const why=err;rec=null;try{r.abort()}catch{}if(m.isConnected){m.textContent=label;m.classList.remove("live")}if(view!=="speak")return;
    if(heard.trim())translate(heard);else if(why!=="aborted"||r.stopped)trMsg(why==="not-allowed"||why==="service-not-allowed"?"The microphone is blocked. Allow it for this app in your phone’s settings.":why==="network"?"Listening needs internet. You can type instead.":"I did not hear anything. Try again, or tap the box and use the microphone on your keyboard, then tap Translate.")};
  r.onend=()=>r.finish();wait(30000);
  try{r.start()}catch{clearTimeout(timer);rec=null;m.textContent=label;m.classList.remove("live");trMsg("The microphone did not start. You can type instead.")}}

/* ---- moving data between phones: a text code, never uploaded ---- */
const pack=o=>"JT1:"+btoa(Array.from(new TextEncoder().encode(JSON.stringify(o)),b=>String.fromCharCode(b)).join(""));
const unpack=t=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g,"").match(/JT1:([A-Za-z0-9+/=]+)/)[1]),c=>c.charCodeAt())));
const str=(v,n)=>typeof v==="string"?v.slice(0,n):"", obj=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{}, day8=v=>/^\d{4}-\d\d-\d\d$/.test(v)?v:"";
// keep only fields we know, so a damaged code cannot break the app
function clean(o){
  const r={kind:o.kind==="backup"?"backup":"share",hotels:{},done:{},mine:[],plan:{},dnote:{}};
  for(const[k,v]of Object.entries(obj(o.hotels)))if(T.places.some(p=>p.id===k)){const h=obj(v);r.hotels[k]={booked:!!h.booked,free:day8(h.free),ref:str(h.ref,80),paid:+h.paid>0?+h.paid:0}}
  const ok=new Set([...T.book.map(b=>b.id),...T.pack.map(p=>p[0]),...T.save.map(x=>x[0])]);for(const k in obj(o.done))if(ok.has(k)&&o.done[k]===true)r.done[k]=true;
  for(const p of Array.isArray(o.mine)?o.mine:[])if(/^my-\w+$/.test(p?.id)&&KINDS[p.type]&&p.type!=="stay"&&T.cities[p.city]&&str(p.name,80))r.mine.push({id:p.id,type:p.type,city:p.city,name:str(p.name,80),area:"Added by us",note:str(p.note,300),ja:str(p.ja,80),price:"",mine:true});
  const ids=new Set([...T.places,...mine,...r.mine].map(p=>p.id));
  for(const x of T.days){const l=obj(o.plan)[x.d],n=str(obj(o.dnote)[x.d],2000);if(Array.isArray(l))r.plan[x.d]=[...new Set(l)].filter(i=>ids.has(i));if(n)r.dnote[x.d]=n}
  if(r.kind==="backup"){r.notes=str(o.notes,20000);r.budget=+o.budget>0?+o.budget:0;r.spend=(Array.isArray(o.spend)?o.spend:[]).filter(s=>s&&isFinite(s.yen)&&day8(s.date)).map((s,i)=>({id:/^\w+$/.test(s.id)?s.id:"r"+i,yen:+s.yen,cat:str(s.cat,40),note:str(s.note,80),date:s.date,...(["both","friend"].includes(s.split)?{split:s.split}:{}),...(isFinite(s.settle)&&s.settle?{settle:+s.settle}:{})}))}
  return r}
function take(r){
  if(r.kind==="backup"){hb=r.hotels;done=r.done;mine=r.mine;plan=r.plan;dnote=r.dnote;spend=r.spend;budget=r.budget||T.budget;save("notes",r.notes);save("spend",spend);save("budget",budget)}
  else{
    for(const k in r.hotels){const a=hb[k]||{},b=r.hotels[k];hb[k]={booked:!!a.booked||b.booked,free:b.free||a.free||"",ref:b.ref||a.ref||"",paid:b.paid||a.paid||0}}
    for(const k in r.done)if(k.startsWith("b-"))done[k]=true;
    mine=[...mine.filter(p=>!r.mine.some(q=>q.id===p.id)),...r.mine];
    for(const d in r.plan)plan[d]=[...new Set([...(plan[d]||[]),...r.plan[d]])];
    for(const d in r.dnote){const a=dnote[d]||"",b=r.dnote[d];dnote[d]=!a||b.includes(a)?b:a.includes(b)?a:a+"\n"+b}}
  return[["hotels",hb],["done",done],["mine",mine],["plan",plan],["dnote",dnote]].map(([k,v])=>save(k,v)).every(Boolean)}
let waiting=null;
function bring(t){
  const m=$("#codemsg");if(!m)return;let r;
  try{r=clean(unpack(t))}catch{m.textContent="That is not the whole message. Copy all of it and try again.";return}
  if(r.kind==="backup"){waiting=r;m.innerHTML='This is a full backup. It replaces everything on this phone. <button data-replace="1">Replace everything</button>';return}
  const ok=take(r);draw(true);$("#codemsg").textContent=ok?"Done. You have the latest bookings and places.":"This phone is not letting the app save."}
async function give(b,kind){
  const o={kind,hotels:hb,done:kind==="share"?Object.fromEntries(Object.entries(done).filter(([k])=>k.startsWith("b-"))):done,mine,plan,dnote};
  if(kind==="backup")Object.assign(o,{spend,budget,notes:load("notes","")});
  const text=(kind==="share"?"Japan trip update. Copy this whole message. In the app tap Help, scroll down and tap “Load the message I copied”.\n\n":"Japan trip backup. To restore it, copy this whole message. In the app tap Help, scroll down and tap “Load the message I copied”.\n\n")+pack(o);
  if(navigator.share)try{await navigator.share({text});return}catch(e){if(e.name==="AbortError")return}
  try{await navigator.clipboard.writeText(text);b.textContent="Copied. Paste it in a message"}catch{$("#code").value=text;$("#codemsg").textContent="Copy the text in the box and send it.";$("#code").closest("details").open=true}}

/* ---- events ---- */
addEventListener("hashchange",()=>{if(rec){const r=rec;rec=null;r.abort()}draw()});
main.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.day){day=d.day;draw()}
  else if(d.open){day=d.open;location.hash="today"}
  else if(d.show){const p=place(d.show);showCard(`<div class="ask" lang="ja">ここへ行きたいです。お願いします。</div><div class="jn" lang="ja">${esc(p.ja)}</div>${p.addr?`<div class="ja2" lang="ja">${esc(p.addr.replace(/-/g,"\u2011"))}</div>`:""}${p.tel?`<div class="ja2">${p.tel}</div>`:""}<div class="en2">I would like to go here, please.<br>${esc(p.name)}</div>`,"ここへ行きたいです。お願いします。"+p.ja)}
  else if(d.seen){seen[d.seen]=true;save("seen",seen);draw()}
  else if(b.id==="install"&&ask){const a=ask;ask=null;a.prompt();a.userChoice?.then(()=>draw(true))}
  else if(b.id==="mic")listen();
  else if(b.id==="trgo")translate($("#trin").value);
  else if(d.from){clearTimeout(trWait);if(rec){const r=rec;rec=null;r.abort()}trNo++;tr={from:d.from,text:"",out:""};$("#trbox").innerHTML=trBox()}
  else if(d.tr==="say")trSay();
  else if(d.tr==="show")showCard(`<div class="jn" lang="${tr.from==="en"?"ja":"en"}">${esc(tr.out)}</div><div class="en2">${esc(tr.text)}</div>`,tr.out,tr.from==="en"?"ja-JP":"en-US");
  else if(d.hear)talk(T.phrases[d.hear][1]);
  else if(d.phrase){const p=T.phrases[d.phrase];showCard(`<div class="jn" lang="ja">${p[1]}</div><div class="en2">${p[0]}<br>${p[2]}</div>`,p[1].replace(/＿/g,""))}
  else if(d.del){if(b.dataset.sure){spend=spend.filter(s=>s.id!==d.del);save("spend",spend);draw(true)}else{b.dataset.sure=1;b.textContent="Tap again"}}
  else if(b.id==="allopen"){const l=[...document.querySelectorAll(".full")],o=l.some(x=>!x.open);l.forEach(x=>x.open=o);b.textContent=o?"Close all days":"Open all days"}
  else if(d.unplan){plan[d.on]=(plan[d.on]||[]).filter(i=>i!==d.unplan);save("plan",plan);draw(true)}
  else if(d.drop){if(!d.sure){d.sure=1;b.textContent="Tap again to delete";return}mine=mine.filter(p=>p.id!==d.drop);for(const k in plan)plan[k]=plan[k].filter(i=>i!==d.drop);save("mine",mine);save("plan",plan);draw(true)}
  else if(b.id==="settle"){const n=Math.round(spend.reduce((a,s)=>a+(s.settle||(s.split==="both"?s.yen/2:s.split==="friend"?-s.yen/2:0)),0));spend.push({id:Date.now()+"",yen:0,cat:"Other",note:(n>0?"Friend paid you back ":"You paid your friend back ")+yen(Math.abs(n)),date:today(),settle:-n});save("spend",spend);draw(true)}
  else if(b.id==="setbudget"){b.outerHTML='<form id="bf" style="display:flex;gap:8px"><input id="bv" inputmode="numeric" aria-label="Budget in yen" placeholder="Budget in yen"><button class="main">Save</button></form>';$("#bv").focus()}
  else if(b.id==="send")give(b,"share");
  else if(b.id==="backup")give(b,"backup");
  else if(b.id==="loadcode")bring($("#code").value);
  else if(b.id==="pasteload"){const byHand=()=>{const t=$("#code");t.closest("details").open=true;t.focus();$("#codemsg").textContent="Press and hold the box below, tap Paste, then tap Load it."};
    if(navigator.clipboard?.readText)navigator.clipboard.readText().then(bring,byHand);else byHand()}
  else if(d.replace){const r=waiting;waiting=null;if(r){const ok=take(r);draw(true);$("#codemsg").textContent=ok?"Loaded. Your backup is back.":"This phone is not letting the app save."}}
  else if(b.id==="setrate"){
    if(rate.manual){rate={...T.rate};save("rate",rate);draw(true);getRate()}
    else{b.outerHTML='<form id="rf" style="display:flex;gap:8px"><input id="rv" inputmode="decimal" aria-label="Yen for one dollar" placeholder="Yen for $1"><button class="main">Save</button></form>';$("#rv").focus()}}
  else if(b.id==="copy"){const t=spend.map(s=>[s.date,s.cat,s.yen,s.note].join("\t")).join("\n");navigator.clipboard.writeText(t).then(()=>b.textContent="Copied",()=>b.textContent="Copy did not work")}
});
main.addEventListener("submit",e=>{
  e.preventDefault();
  if(e.target.id==="rf"){const v=num($("#rv").value);if(v>50&&v<400){rate={yen:v,date:today(),manual:true};save("rate",rate);draw(true)}else $("#rv").setAttribute("placeholder","Try a number like 162"),$("#rv").value=""}
  if(e.target.id==="bf"){const v=num($("#bv").value.replace(/[¥\s]/g,""));if(v>0){budget=Math.round(v);save("budget",budget);draw(true)}else $("#bv").value=""}
  if(e.target.id==="own"){const n=$("#on").value.trim();if(!n)return;const p={id:"my-"+Date.now().toString(36),type:$("#ot").value,city:e.target.dataset.city,name:n,area:"Added by us",note:$("#oo").value.trim(),ja:$("#oj").value.trim(),price:"",mine:true};
    mine.push(p);save("mine",mine);location.hash=p.city+"-"+p.type}
  if(e.target.id==="spend"){const v=num($("#sy").value.replace(/[¥\s]/g,""));if(!(v>0)){$("#sy").value="";$("#sy").focus();return}
    spend.push({id:Date.now()+"",yen:Math.round(v),cat:$("#sc").value,note:$("#sn").value.trim(),date:today(),split:$("#sp").value});
    const ok=save("spend",spend);draw(true);if(!ok)$("#spend").insertAdjacentHTML("afterend","<p>This phone is not letting the app save. Your entry will be lost when you close it.</p>")}
});
main.addEventListener("input",e=>{
  const t=e.target,v=num(t.value.replace(/[¥$\s]/g,""));
  if(t.id==="cy"){$("#cd").value=v?(v/rate.yen).toFixed(2):"";save("conv",t.value)}
  if(t.id==="cd"){const y=v?Math.round(v*rate.yen).toLocaleString("en-US"):"";$("#cy").value=y;save("conv",y)}
  if(t.id==="find"){const q=t.value.trim().toLowerCase(),r=q?all().filter(p=>[p.name,p.area,p.note,KINDS[p.type],T.cities[p.city].en,p.ja].join(" ").toLowerCase().includes(q)):[];
    $("#line").hidden=!!q;$("#found").innerHTML=q?r.map(p=>item(p)).join("")||"<p>Nothing matches. Try a shorter word, like ramen or club.</p>":""}
  if(t.dataset.dnote){dnote[t.dataset.dnote]=t.value;save("dnote",dnote)}
  if(t.id==="trin"&&!canHear){clearTimeout(trWait);trWait=setTimeout(()=>{if(t.isConnected&&t.value.trim()&&t.value.trim()!==tr.text)translate(t.value)},1800)}
  if(t.id==="notes")save("notes",t.value)});
main.addEventListener("focusin",e=>{if(e.target.id==="cy"||e.target.id==="cd")e.target.select()});
main.addEventListener("toggle",e=>{if(e.target.id==="saver")saveOpen=e.target.open;const h=e.target.dataset?.h;if(h){if(e.target.open)openH=h;else if(openH===h)openH=null}},true);
main.addEventListener("change",e=>{const f=e.target.dataset?.hb;if(f){const id=e.target.dataset.id;hb[id]={...hb[id],[f]:f==="booked"?e.target.checked:f==="paid"?Math.round(num(e.target.value.replace(/[¥\s]/g,"")))||0:e.target.value.trim()};save("hotels",hb);if(f!=="ref")draw(true)}const c=e.target.dataset?.check;if(c){done[c]=e.target.checked;save("done",done);if(view==="book")draw(true);if(c.startsWith("s-")){saveOpen=true;draw(true)}}
  const q=e.target.dataset?.plan,to=e.target.value;if(q&&to){plan[to]=[...new Set([...(plan[to]||[]),q])];save("plan",plan);e.target.outerHTML=`<button data-open="${to}">Added. Open ${fmt(to)}</button>`}});
document.querySelector('nav a[href="#today"]').onclick=()=>{day=null;if(view==="today")draw()};
$("#close").onclick=()=>{if(canTalk)speechSynthesis.cancel();$("#card").close()};
$("#update").onclick=()=>location.reload();

/* ---- online, offline and updates ---- */
const net=()=>$("#net").textContent=navigator.onLine?"Online":"Offline, using saved copy";
async function look(){
  if(!navigator.onLine)return;getRate();getWeather();
  try{const r=await fetch("trip.js?check="+Date.now(),{cache:"no-store"});if(!r.ok)return;
    const m=(await r.text()).match(/version:\s*"([^"]+)"/);if(m&&m[1]!==T.version)$("#update").hidden=false}catch{}}
addEventListener("online",()=>{net();look()});addEventListener("offline",net);
document.addEventListener("visibilitychange",()=>{if(!document.hidden){net();look();if(!typing()&&view==="today")draw(true)}});
net();draw();look();
const setSW=s=>{state.sw=s;const e=$("#sw");if(e)e.textContent=swText()};
try{
  navigator.serviceWorker.register("sw.js").then(()=>navigator.serviceWorker.ready).then(()=>setSW("ready")).catch(()=>setSW("none"));
  navigator.storage?.persist?.().catch(()=>{});
}catch{setSW("none")}
}
