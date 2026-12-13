"use strict";
/* سياحة السعودية — تطبيق مستقل. البيانات من data/places.json + data/regions.json
   المفضلة/التقييم/التعليقات/الخطط محلية على الجهاز في هذا الإصدار. */
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = {
  get(k, d){ try{ const v = localStorage.getItem("saudiTourism."+k); return v ? JSON.parse(v) : d; }catch{ return d; } },
  set(k, v){ try{ localStorage.setItem("saudiTourism."+k, JSON.stringify(v)); }catch{} }
};

/* أيقونات SVG مخصصة (لا إيموجي) */
const ICONS = {
  landmark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 21h16M6 21V10m4 11V10m4 11V10m4 11V10M3 10l9-6 9 6z"/></svg>',
  hotel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M2 21h20M16 9h3a2 2 0 0 1 2 2v10M8 7h2m-2 4h2m-2 4h2m2-8h2m-2 4h2m-2 4h2"/></svg>',
  route:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h6a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6" stroke-dasharray="3 3"/></svg>',
  heritage:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 21V8l7-5 7 5v13M5 21h14M10 21v-6h4v6M12 8v.01"/></svg>',
  nature:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21v-8m0 0c0-4 3-7 8-7 0 5-3 8-8 7zm0-2C12 7 9 4 4 4c0 5 3 8 8 7z"/></svg>',
  coast:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 15c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 20c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M12 3v8m0-8c-3 0-5 2-5 5 2 0 4-1 5-3 1 2 3 3 5 3 0-3-2-5-5-5z"/></svg>',
  mountain:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 20l6-11 4 6 3-4 5 9zM9 9l1.5 2.5L9 13l-1.5-1.5z"/></svg>',
  city:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 21h18M6 21V9h5v12M11 21V4h6v17M17 21v-8h4v8M8.5 12h.01M8.5 16h.01M14 8h.01M14 12h.01M14 16h.01"/></svg>',
  religious:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3c3 3 6 5 6 9H6c0-4 3-6 6-9zM5 21v-9h14v9M3 21h18M10 21v-4a2 2 0 0 1 4 0v4"/></svg>',
  family:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2.4"/><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5M16 15.4c2.6.2 5 1.8 5 4.6"/></svg>',
  all:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/></svg>',
  heart:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-8-5.3-10-10C.6 7.6 2.6 4 6.2 4c2.2 0 3.9 1.2 5.8 3.4C13.9 5.2 15.6 4 17.8 4 21.4 4 23.4 7.6 22 11c-2 4.7-10 10-10 10z"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>',
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.5 4.5l2 2m11 11l2 2m0-15l-2 2m-11 11l-2 2"/></svg>',
  bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15zM10 21a2.2 2.2 0 0 0 4 0"/></svg>',
  palm:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22c0-6 .5-10 2-14M14 8C11 4 6 3 3 5c3 2 7 3 11 3zm0 0c1-4 5-6 8-5-1 3-4 5-8 5zm0 0c-1-4-4-6-7-6 1 3 4 5 7 6z"/></svg>'
};
const CATS = [
  {key:"", label:"الكل", ic:"all"},
  {key:"تراث", label:"تراث وتاريخ", ic:"heritage"},
  {key:"طبيعة", label:"طبيعة", ic:"nature"},
  {key:"ساحل", label:"ساحل وبحر", ic:"coast"},
  {key:"جبال", label:"جبال", ic:"mountain"},
  {key:"مدينة", label:"مدينة وعائلي", ic:"city"},
  {key:"ديني", label:"ديني", ic:"religious"}
];
const SYNONYMS = {
  "بحر":"ساحل شاطئ كورنيش جزيرة","شاطئ":"ساحل بحر","جبل":"جبال قمة سودة","تمور":"تمر بريدة سوق","تمر":"تمور",
  "واحة":"نخيل أحساء عيون","نخيل":"واحة تمر","أثري":"تراث تاريخ قلعة قصر","قلعة":"حصن تراث","قصر":"تراث",
  "صحراء":"كثبان رمال نفود","رمال":"كثبان صحراء","وادي":"طبيعة","منتزه":"حديقة عائلي","حديقة":"منتزه عائلي",
  "فندق":"فنادق إقامة","منتجع":"فندق","مسجد":"ديني حرم نبوي","حرم":"مسجد مكة","نبوي":"مسجد مدينة",
  "علا":"العلا","حجر":"مدائن","درعية":"طريف","طريف":"درعية"
};
const state = {
  tab:"landmarks", region:"", cat:"", query:"", sort:"featured", view:"grid",
  favOnly:false, userLoc:null, data:{landmarks:[],hotels:[]}, regions:[], mapZoom:1, heroTimer:null
};
const favs = () => new Set(store.get("favs", []));
const visited = () => new Set(store.get("visited", []));
const ratings = () => store.get("ratings", {});
const comments = () => store.get("comments", {});

function toast(msg){
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(t._h); t._h = setTimeout(()=>t.classList.add("hidden"), 3200);
}
function haversine(a,b,c,d){
  if([a,b,c,d].some(v=>v==null||isNaN(v))) return null;
  const R=6371, rad=x=>x*Math.PI/180;
  const h=Math.sin(rad(c-a)/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(rad(d-b)/2)**2;
  return 2*R*Math.asin(Math.sqrt(h));
}
const fmtDist = km => km==null ? "" : km<1 ? Math.round(km*1000)+" م" : km<100 ? km.toFixed(1)+" كم" : Math.round(km)+" كم";
const fmtNum = n => n==null ? "—" : Number(n).toLocaleString("ar-SA");
function catKey(p){
  const t = (p.category||"")+" "+(p.name||"")+" "+(p.summary||"");
  if(/ديني|مسجد|حرم|نبوي|قباء|قبلتين/.test(t)) return "ديني";
  if(/ساحل|شاطئ|جزيرة|كورنيش|بحر|فرسان/.test(t)) return "ساحل";
  if(/جبل|قمة|سودة|فيفا|هدا|شفا|عقبة/.test(t)) return "جبال";
  if(/طبيع|وادي|غابة|منتزه|واحة|محمية|كثبان|بحيرة|شلال/.test(t)) return "طبيعة";
  if(/مدينة|حي|سوق|برج|متحف|عائلي|واجهة/.test(t)) return "مدينة";
  return "تراث";
}
function imgUrl(im, width=900){
  if(!im || !im.url) return "";
  let u = im.url;
  if(u.includes("Special:FilePath") && !u.includes("width=")) u += (u.includes("?")?"&":"?")+"width="+width;
  return u;
}
function mediaHTML(p, cls=""){
  const im = (p.images||[])[0];
  if(im && im.url) return `<img src="${esc(imgUrl(im))}" alt="${esc(p.name)}" loading="lazy" decoding="async" onerror="this.parentElement.innerHTML=window.__pattern('${esc(p.id)}')">`;
  return patternHTML(p);
}
function patternHTML(p){
  const ic = state.tab==="hotels" ? "hotel" : (CATS.find(c=>c.key===catKey(p))||{}).ic || "palm";
  return `<div class="pattern"><div><div class="p-ic">${ICONS[ic]||ICONS.palm}</div><b>${esc(p.name)}</b><span>${esc(p.city||"")} · ${esc(p.region||"")}</span></div></div>`;
}
window.__pattern = id => {
  const p = [...state.data.landmarks, ...state.data.hotels].find(x=>x.id===id);
  return p ? patternHTML(p) : "";
};
function nearestOf(p, list){
  let best=null, bd=1e18;
  for(const q of list){ if(q.id===p.id) continue;
    const d=haversine(p.lat,p.lng,q.lat,q.lng); if(d!=null && d<bd){bd=d;best=q;} }
  return best ? {place:best, km:bd} : null;
}
function matchesQuery(p, q){
  if(!q) return true;
  const hay = [p.name,p.city,p.region,p.category,p.summary,p.description,(p.amenities||[]).join(" ")].join(" ").toLowerCase();
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  return terms.every(t => hay.includes(t) || (SYNONYMS[t]||"").split(" ").some(s=>s && hay.includes(s)));
}
function currentList(){
  let list = state.tab==="hotels" ? state.data.hotels : state.data.landmarks;
  list = list.filter(p =>
    (!state.region || p.region===state.region) &&
    (!state.cat || state.tab==="hotels" || catKey(p)===state.cat) &&
    (!state.favOnly || favs().has(p.id)) &&
    matchesQuery(p, state.query));
  const r = ratings();
  const withDist = list.map(p=>({...p, _dist: state.userLoc ? haversine(state.userLoc.lat,state.userLoc.lng,p.lat,p.lng) : null}));
  if(state.sort==="nearest" && state.userLoc) withDist.sort((a,b)=>(a._dist??1e9)-(b._dist??1e9));
  else if(state.sort==="rated") withDist.sort((a,b)=>((r[b.id]||0)-(r[a.id]||0)) || a.name.localeCompare(b.name,"ar"));
  else if(state.sort==="alpha") withDist.sort((a,b)=>a.name.localeCompare(b.name,"ar"));
  else withDist.sort((a,b)=>((b.images?.length?1:0)-(a.images?.length?1:0)));
  return withDist;
}

/* ---------- العرض ---------- */
function renderCounts(){
  $("#countLandmarks").textContent = state.data.landmarks.length;
  $("#countHotels").textContent = state.data.hotels.length;
  $("#heroStats").innerHTML =
    `<span class="stat-line">${state.data.landmarks.length} معلماً · ${state.data.hotels.length} فندقاً · 13 منطقة</span>`;
}
function renderRegions(){
  const strip = $("#regionStrip");
  strip.innerHTML = `<button class="region-pill ${!state.region?"active":""}" data-region="" type="button">كل المملكة</button>` +
    state.regions.map(r=>`<button class="region-pill ${state.region===r.name?"active":""}" data-region="${esc(r.name)}" type="button">${esc(r.name)}</button>`).join("");
  $$(".region-pill", strip).forEach(b=>b.onclick=()=>{ state.region=b.dataset.region; renderAll(); updateHero(); });
  const card = $("#regionCard");
  const r = state.regions.find(x=>x.name===state.region);
  if(!r){ card.classList.add("hidden"); return; }
  const lm = state.data.landmarks.filter(p=>p.region===r.name).length;
  const ht = state.data.hotels.filter(p=>p.region===r.name).length;
  card.classList.remove("hidden");
  card.innerHTML = `<div class="region-head"><div><h2>منطقة ${esc(r.name)}</h2>
    <p class="region-tag">${esc(r.tagline||"")} · العاصمة ${esc(r.capital)} · ${lm} معلماً و${ht} فندقاً في التطبيق</p></div>
    <button class="btn ghost small" id="regionMore" type="button" aria-expanded="false">التفاصيل</button></div>
    <div class="region-more hidden" id="regionMoreBody">
    <p>${esc(r.about||"")}</p>
    <div class="region-facts">
      <span class="fact">العاصمة: <b>${esc(r.capital)}</b></span>
      <span class="fact">المساحة: <b>${fmtNum(r.areaKm2)} كم²</b> تقريباً</span>
      <span class="fact">السكان: <b>${fmtNum(r.population2022)}</b> (تعداد 2022)</span>
      <span class="fact">في التطبيق: <b>${lm} معلم · ${ht} فندق</b></span>
    </div>
    <div class="highlight-chips">${(r.highlights||[]).map(h=>`<span>${esc(h)}</span>`).join("")}</div></div>`;
  const moreBtn=$("#regionMore",card);
  moreBtn.onclick=()=>{
    const body=$("#regionMoreBody",card), open=body.classList.toggle("hidden")===false;
    moreBtn.textContent=open?"إخفاء":"التفاصيل";
    moreBtn.setAttribute("aria-expanded",String(open));
  };
}
function renderCats(){
  const wrap = $("#catChips");
  wrap.innerHTML = CATS.map(c=>`<button class="chip ${state.cat===c.key?"active":""}" data-cat="${c.key}" type="button"><span class="tab-ic">${ICONS[c.ic]}</span>${c.label}</button>`).join("");
  wrap.style.display = state.tab==="hotels" ? "none" : "";
  $$(".chip", wrap).forEach(b=>b.onclick=()=>{ state.cat=b.dataset.cat; renderAll(); });
}
function cardHTML(p){
  const isHotel = state.tab==="hotels";
  const fav = favs().has(p.id), vis = visited().has(p.id), myRate = ratings()[p.id];
  const price = isHotel
    ? (p.pricePerNight ? `<span class="price">${fmtNum(p.pricePerNight)} ${esc(p.currency||"ر.س")} / ليلة</span>` : `<span class="price">السعر عند التواصل</span>`)
    : `<span class="dist">${esc(p.category||"")}</span>`;
  return `<article class="card" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.name)}">
    <div class="card-media">${mediaHTML(p)}
      <div class="card-badges"><span class="badge">${esc(p.region)}</span></div>
      <button class="fav-btn ${fav?"on":""}" data-fav="${esc(p.id)}" type="button" aria-label="مفضلة">${ICONS.heart}</button>
    </div>
    <div class="card-body">
      <h3>${esc(p.name)}</h3>
      <div class="card-meta"><span>${esc(p.city||"")}</span>${p.stars?`<span class="stars">${"★".repeat(p.stars)}</span>`:""}${p._dist!=null?`<span class="dist">يبعد ${fmtDist(p._dist)}</span>`:""}${vis?`<span class="visited-tag">زرتها</span>`:""}${myRate?`<span class="stars">${"★".repeat(myRate)}</span>`:""}</div>
      <p class="card-sum">${esc(p.summary||"")}</p>
      <div class="card-foot">${price}<span class="card-go" aria-hidden="true">←</span></div>
    </div></article>`;
}
function renderGrid(){
  const list = currentList();
  const grid = $("#grid");
  $("#mapWrap").classList.toggle("hidden", state.view!=="map");
  grid.classList.toggle("hidden", state.view==="map");
  $("#emptyState").classList.toggle("hidden", list.length>0);
  $("#resultsNote").textContent = list.length
    ? `${list.length} ${state.tab==="hotels"?"فندقاً":"معلماً"}${state.region?` في منطقة ${state.region}`:" في المملكة"}${state.query?` لبحث «${state.query}»`:""}`
    : "";
  grid.innerHTML = list.map(cardHTML).join("");
  $$(".card", grid).forEach(c=>{
    c.onclick = e=>{ if(e.target.closest("[data-fav]")) return; openDetail(c.dataset.id); };
    c.onkeydown = e=>{ if(e.key==="Enter") openDetail(c.dataset.id); };
  });
  $$("[data-fav]", grid).forEach(b=>b.onclick=e=>{ e.stopPropagation(); toggleFav(b.dataset.fav); });
  if(state.view==="map") renderMap(list);
}
function toggleFav(id){
  const f = favs(); f.has(id) ? f.delete(id) : f.add(id);
  store.set("favs", [...f]); renderGrid();
  toast(f.has(id) ? "أُضيف إلى مفضلتك على هذا الجهاز" : "أُزيل من المفضلة");
}
/* خريطة تخطيطية مدمجة: إسقاط إحداثيات حقيقي على مخطط تقريبي للمملكة، تعمل دون اتصال */
const SAUDI_OUTLINE = [[34.6,29.2],[38.8,32.0],[42.0,31.9],[46.6,29.1],[48.8,28.4],[50.8,26.6],[51.6,24.6],[55.7,24.2],[55.0,22.5],[52.0,19.0],[48.9,18.9],[45.0,17.2],[42.6,16.4],[41.8,17.6],[40.0,20.3],[38.8,24.0],[36.6,26.3],[34.9,28.3]];
function renderMap(list){
  const stage = $("#mapStage");
  $("#mapTitle").textContent = state.tab==="hotels" ? "خريطة الفنادق" : "خريطة المعالم";
  const W=900,H=620, lng0=33.5,lng1=56.5,lat0=15.5,lat1=33.0;
  const X=lng=>(lng-lng0)/(lng1-lng0)*W, Y=lat=>H-(lat-lat0)/(lat1-lat0)*H;
  const z=state.mapZoom, cx=W/2, cy=H/2;
  const outline = SAUDI_OUTLINE.map(([lng,lat],i)=>(i?"L":"M")+X(lng).toFixed(1)+" "+Y(lat).toFixed(1)).join(" ")+" Z";
  const pins = list.filter(p=>p.lat&&p.lng).map(p=>`
    <g class="map-pin" data-id="${esc(p.id)}" transform="translate(${X(p.lng).toFixed(1)},${Y(p.lat).toFixed(1)})">
      <circle r="${7/z+3}" fill="${state.tab==="hotels"?"#12a594":"#c9973f"}"/>
      <text y="${-12/z-4}" text-anchor="middle" font-size="${12/z+3}">${esc(p.city||p.name)}</text>
    </g>`).join("");
  const me = state.userLoc ? `<g transform="translate(${X(state.userLoc.lng)},${Y(state.userLoc.lat)})"><circle r="${9/z+3}" fill="#d6455b" stroke="#fff" stroke-width="2"/><text y="${-14/z-4}" text-anchor="middle" font-size="${12/z+3}" font-weight="700">موقعك</text></g>` : "";
  const regionLabels = state.regions.map(r=>`<text x="${X(r.lng)}" y="${Y(r.lat)}" text-anchor="middle" font-size="${13/z+3}" fill="rgba(74,44,20,.45)" font-weight="700">${esc(r.name)}</text>`).join("");
  stage.innerHTML = `<svg viewBox="${cx-W/2/z} ${cy-H/2/z} ${W/z} ${H/z}" role="img" aria-label="خريطة تخطيطية للمملكة">
    <path d="${outline}" fill="rgba(201,151,63,.20)" stroke="#a97c2f" stroke-width="${2/z+0.6}"/>
    ${regionLabels}${pins}${me}</svg>`;
  $$(".map-pin", stage).forEach(g=>g.onclick=()=>openDetail(g.dataset.id));
}

/* ---------- التفاصيل ---------- */
let detailState = {place:null, img:0};
function openDetail(id){
  const p = [...state.data.landmarks, ...state.data.hotels].find(x=>x.id===id);
  if(!p) return;
  detailState = {place:p, img:0};
  history.replaceState(null,"","#/place/"+id);
  renderDetail();
  $("#detail").classList.remove("hidden");
  document.body.style.overflow="hidden";
  const stats = store.get("stats",{visits:0,views:{}});
  stats.views[id]=(stats.views[id]||0)+1; store.set("stats",stats);
}
function closeDetail(){
  $("#detail").classList.add("hidden"); document.body.style.overflow="";
  history.replaceState(null,"",location.pathname+location.search);
  renderGrid();
}
function renderDetail(){
  const p = detailState.place; if(!p) return;
  const isHotel = state.data.hotels.some(h=>h.id===p.id);
  const images = (p.images||[]).filter(i=>i.url);
  const im = images[detailState.img];
  const fav = favs().has(p.id), vis = visited().has(p.id), myRate = ratings()[p.id]||0;
  const nearHotel = nearestOf(p, state.data.hotels);
  const nearLand = nearestOf(p, state.data.landmarks);
  const myComments = comments()[p.id]||[];
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  const rooms = (p.rooms||[]).filter(r=>r.name);
  $("#detailSheet").innerHTML = `
    <div class="detail-hero">
      ${im?`<img src="${esc(imgUrl(im,1400))}" alt="${esc(p.name)}" onerror="this.outerHTML=window.__pattern('${esc(p.id)}')">`:patternHTML(p)}
      <button class="detail-close" id="detailClose" type="button" aria-label="إغلاق">×</button>
      ${images.length>1?`<div class="gallery-nav">
        <button class="gal-btn" id="galPrev" type="button" aria-label="الصورة السابقة">›</button>
        <span class="gal-count">${detailState.img+1} / ${images.length}</span>
        <button class="gal-btn" id="galNext" type="button" aria-label="الصورة التالية">‹</button></div>`:""}
    </div>
    <div class="detail-body">
      <h2>${esc(p.name)}</h2>
      <div class="detail-meta">
        <span>${esc(p.city||"")} · منطقة ${esc(p.region||"")}</span>
        ${p.category?`<span>${esc(p.category)}</span>`:""}
        ${p.stars?`<span class="stars">${"★".repeat(p.stars)}</span>`:""}
        ${state.userLoc?`<span>يبعد عنك ${fmtDist(haversine(state.userLoc.lat,state.userLoc.lng,p.lat,p.lng))}</span>`:""}
      </div>
      <p><strong>${esc(p.summary||"")}</strong></p>
      ${p.description?`<p>${esc(p.description)}</p>`:""}
      ${p.history?`<h3>نبذة تاريخية</h3><p>${esc(p.history)}</p>`:""}
      ${p.importance?`<h3>الأهمية</h3><p>${esc(p.importance)}</p>`:""}
      ${(p.facts||[]).length?`<h3>حقائق سريعة</h3><div class="facts-grid">${p.facts.map(f=>`<span class="fact">${esc(f)}</span>`).join("")}</div>`:""}
      ${(p.amenities||[]).length?`<h3>المرافق</h3><div class="amenities">${p.amenities.map(a=>`<span>${esc(a)}</span>`).join("")}</div>`:""}
      ${isHotel?`<p class="price" style="font-size:1.15rem">${p.pricePerNight?`${fmtNum(p.pricePerNight)} ${esc(p.currency||"ر.س")} / ليلة <small>(موثق ${esc(p.priceDate||"")})</small>`:"السعر عند التواصل مع الفندق"}</p>`:""}
      ${rooms.length?`<h3>الغرف والشقق</h3><table class="rooms"><tr><th>النوع</th><th>السعة</th><th>السعر</th><th>الحالة</th></tr>
        ${rooms.map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(r.capacity||"—")}</td><td>${r.price?fmtNum(r.price)+" ر.س":"عند التواصل"}</td><td>${r.status==="booked"?"محجوزة":"متاحة"}</td></tr>`).join("")}</table>`:""}
      <div class="detail-actions">
        <button class="btn small ${fav?"gold":"ghost"}" id="dFav" type="button">${fav?"في مفضلتي":"أضف للمفضلة"}</button>
        <button class="btn small ${vis?"teal":"ghost"}" id="dVisited" type="button">${vis?"زرتها ✓":"علّم: زرتها"}</button>
        <button class="btn ghost small" id="dSpeak" type="button">استمع للوصف</button>
        <button class="btn ghost small" id="dShare" type="button">مشاركة</button>
        <a class="btn ghost small" href="${mapUrl}" target="_blank" rel="noopener">الموقع على الخرائط</a>
        ${isHotel && p.officialUrl?`<a class="btn gold small" href="${esc(p.officialUrl)}" target="_blank" rel="noopener">الحجز / الموقع الرسمي</a>`:""}
        ${isHotel && !p.officialUrl?`<a class="btn gold small" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name+" "+(p.city||""))}" target="_blank" rel="noopener">تواصل عبر الخرائط</a>`:""}
      </div>
      <div class="near-box">
        ${nearLand?`<div>أقرب معلم: <a href="#" data-open="${esc(nearLand.place.id)}">${esc(nearLand.place.name)}</a> · ${fmtDist(nearLand.km)}</div>`:""}
        ${nearHotel?`<div>أقرب فندق: <a href="#" data-open="${esc(nearHotel.place.id)}">${esc(nearHotel.place.name)}</a> · ${fmtDist(nearHotel.km)}</div>`:""}
        ${p.coordNote?`<div style="color:var(--muted);font-size:.88rem">ملاحظة الموقع: ${esc(p.coordNote)}</div>`:""}
      </div>
      <h3>تقييمك</h3>
      <div class="rate-row" id="rateRow">${[1,2,3,4,5].map(n=>`<button class="rate-star ${n<=myRate?"on":""}" data-rate="${n}" type="button" aria-label="${n} نجوم">★</button>`).join("")}
      <span style="color:var(--muted)">${myRate?`قيّمته ${myRate}/5 على جهازك`:"قيّم تجربتك (يُحفظ على جهازك)"}</span></div>
      <h3>تعليقاتك وتجربتك</h3>
      <div id="commentList">${myComments.length?myComments.map(c=>`<div class="comment"><b>${esc(c.name)}</b> <small>${esc(c.date)}</small><div>${esc(c.text)}</div></div>`).join(""):`<p style="color:var(--muted)">لا تعليقات بعد على هذا الجهاز. التعليقات العامة تحتاج خدمة سحابية منفصلة لاحقاً.</p>`}</div>
      <form class="comment-form" id="commentForm">
        <input type="text" id="commentName" placeholder="اسمك" maxlength="40">
        <textarea id="commentText" rows="3" placeholder="اكتب تجربتك…" maxlength="600" required></textarea>
        <button class="btn gold" type="submit">نشر على جهازي</button>
      </form>
      <div class="sources"><h4>المصادر ونسبة الصور</h4><div class="source-chips">
        ${(p.sources||[]).map(s=>s.url?`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`:`<span>${esc(s.name)}</span>`).join("")}
        ${images.map(i=>`<a href="${esc(i.sourcePage||i.url)}" target="_blank" rel="noopener">صورة: ${esc(i.author||"Wikimedia Commons")} · ${esc(i.license||"")}</a>`).join("")}
        ${!images.length?`<span>لا صورة مرخصة موثقة بعد — يُعرض نمط تصميمي</span>`:""}
      </div></div>
    </div>`;
  $("#detailClose").onclick = closeDetail;
  const prev=$("#galPrev"), next=$("#galNext");
  if(prev) prev.onclick=()=>{ detailState.img=(detailState.img-1+images.length)%images.length; renderDetail(); };
  if(next) next.onclick=()=>{ detailState.img=(detailState.img+1)%images.length; renderDetail(); };
  let touchX=null;
  const hero=$(".detail-hero");
  hero.addEventListener("touchstart",e=>touchX=e.touches[0].clientX,{passive:true});
  hero.addEventListener("touchend",e=>{
    if(touchX==null||images.length<2) return;
    const dx=e.changedTouches[0].clientX-touchX;
    if(Math.abs(dx)>45){ detailState.img=(detailState.img+(dx>0?-1:1)+images.length)%images.length; renderDetail(); }
    touchX=null;
  },{passive:true});
  $("#dFav").onclick=()=>{ toggleFav(p.id); renderDetail(); };
  $("#dVisited").onclick=()=>{
    const v=visited(); v.has(p.id)?v.delete(p.id):v.add(p.id);
    store.set("visited",[...v]); renderDetail();
    toast(v.has(p.id)?"سُجلت زيارتك على هذا الجهاز":"أُزيلت علامة الزيارة");
  };
  $("#dSpeak").onclick=()=>speak(p);
  $("#dShare").onclick=()=>shareText(`${p.name} — ${p.city||""}، منطقة ${p.region||""}\n${p.summary||""}`, location.href);
  $$("[data-open]").forEach(a=>a.onclick=e=>{ e.preventDefault(); openDetail(a.dataset.open); $("#detail").scrollTop=0; });
  $$(".rate-star").forEach(b=>b.onclick=()=>{
    const r=ratings(); r[p.id]=Number(b.dataset.rate); store.set("ratings",r); renderDetail();
  });
  $("#commentForm").onsubmit=e=>{
    e.preventDefault();
    const text=$("#commentText").value.trim(); if(!text) return;
    const all=comments(); (all[p.id]=all[p.id]||[]).unshift({
      name:$("#commentName").value.trim()||"زائر", text,
      date:new Date().toLocaleDateString("ar-SA")});
    store.set("comments",all); renderDetail(); toast("حُفظ تعليقك على هذا الجهاز");
  };
}
function speak(p){
  if(!("speechSynthesis" in window)){ toast("القراءة الصوتية غير مدعومة في هذا المتصفح"); return; }
  speechSynthesis.cancel();
  const text=[p.name,p.summary,p.description,p.history].filter(Boolean).join(". ");
  const u=new SpeechSynthesisUtterance(text); u.lang="ar-SA"; u.rate=.95;
  const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith("ar"));
  if(v) u.voice=v;
  speechSynthesis.speak(u);
  toast(v?"جارٍ قراءة الوصف":"جارٍ القراءة بصوت المتصفح الافتراضي");
}
async function shareText(text,url){
  try{
    if(navigator.share){ await navigator.share({title:"سياحة السعودية",text,url}); return; }
    throw 0;
  }catch{
    try{ await navigator.clipboard.writeText(text+"\n"+url); toast("نُسخ النص والرابط"); }
    catch{ toast(url); }
  }
}

/* ---------- الهيرو ---------- */
function updateHero(){
  clearInterval(state.heroTimer);
  let pool = state.data.landmarks.filter(p=>(p.images||[]).length && (!state.region || p.region===state.region));
  if(pool.length<3) pool = state.data.landmarks.filter(p=>(p.images||[]).length);
  pool = pool.slice(0,8);
  const media=$("#heroMedia");
  if(!pool.length){ media.innerHTML=""; return; }
  media.innerHTML=pool.map((p,i)=>`<img src="${esc(imgUrl(p.images[0],1400))}" alt="" class="${i===0?"on":""}" ${i?"loading='lazy'":"fetchpriority='high'"} onerror="this.remove()">`).join("");
  let i=0;
  const show=()=>{
    const imgs=$$("img",media); if(!imgs.length) return;
    i=i%imgs.length;
    imgs.forEach((im,j)=>im.classList.toggle("on",j===i));
    const p=pool[i];
    if(p) $("#heroPlace").textContent=`${p.name} · ${p.city||""} — منطقة ${p.region||""}`;
    i++;
  };
  show();
  state.heroTimer=setInterval(show,5200);
  const r=state.regions.find(x=>x.name===state.region);
  $("#heroKicker").textContent=r?`منطقة ${r.name} — ${r.tagline}`:"من الدرعية إلى فرسان";
  $("#heroTitle").textContent=r?`اكتشف ${r.name}`:"اكتشف معالم السعودية";
}

/* ---------- مخطط الرحلات ---------- */
let currentPlan=null;
function buildPlan(){
  const region=$("#planRegion").value, days=Number($("#planDays").value), interest=$("#planInterest").value;
  let pool=state.data.landmarks.filter(p=>p.region===region && (!interest || catKey(p)===interest));
  if(pool.length<days) pool=state.data.landmarks.filter(p=>p.region===region);
  if(!pool.length){ $("#planResult").innerHTML=`<p>لا معالم كافية في ${esc(region)} بعد لبناء مسار.</p>`; return; }
  pool=[...pool].sort((a,b)=>((b.images?.length?1:0)-(a.images?.length?1:0)));
  const perDay=Math.max(1,Math.min(3,Math.ceil(pool.length/days)));
  const chosen=pool.slice(0,perDay*days);
  const times=["صباحاً","ظهراً","عصراً"];
  const planDays=[];
  for(let d=0;d<days;d++){
    const stops=chosen.slice(d*perDay,(d+1)*perDay);
    if(!stops.length) break;
    const hotel=nearestOf(stops[0],state.data.hotels.filter(h=>h.region===region))||nearestOf(stops[0],state.data.hotels);
    planDays.push({day:d+1,stops:stops.map((s,i)=>({id:s.id,name:s.name,city:s.city,time:times[i]||"مساءً"})),
      hotel:hotel?{id:hotel.place.id,name:hotel.place.name,km:Math.round(hotel.km)}:null});
  }
  currentPlan={region,days,interest,created:new Date().toLocaleDateString("ar-SA"),planDays};
  $("#planResult").innerHTML=planDays.map(d=>`<div class="day-block"><h3>اليوم ${d.day} في ${esc(region)}</h3>
    ${d.stops.map(s=>`<div class="day-stop"><span class="stop-time">${s.time}</span><a href="#" data-open="${esc(s.id)}">${esc(s.name)}</a><span style="color:var(--muted)">${esc(s.city||"")}</span></div>`).join("")}
    ${d.hotel?`<div class="day-stop"><span class="stop-time">إقامة</span><a href="#" data-open="${esc(d.hotel.id)}">${esc(d.hotel.name)}</a><span style="color:var(--muted)">أقرب فندق · ${d.hotel.km} كم تقريباً</span></div>`:""}
    </div>`).join("")+
    `<p style="color:var(--muted)">مسار مقترح من معالم التطبيق الفعلية؛ تحقق من أوقات الزيارة والحجوزات قبل الانطلاق.</p>`;
  $("#planActions").classList.remove("hidden");
  $$("#planResult [data-open]").forEach(a=>a.onclick=e=>{e.preventDefault();openDetail(a.dataset.open);});
}
function renderSavedPlans(){
  const plans=store.get("plans",[]);
  $("#savedPlans").innerHTML=plans.length?`<h3>مساراتك المحفوظة</h3>`+plans.map((p,i)=>
    `<div class="saved-plan"><span><b>${esc(p.region)}</b> · ${p.days} ${p.days>2?"أيام":"يوم"} · ${esc(p.created)}</span>
     <span><button class="btn ghost small" data-plan="${i}" type="button">عرض</button>
     <button class="btn ghost small" data-delplan="${i}" type="button">حذف</button></span></div>`).join(""):"";
  $$("[data-plan]").forEach(b=>b.onclick=()=>{
    const p=store.get("plans",[])[Number(b.dataset.plan)]; if(!p) return;
    $("#planRegion").value=p.region; $("#planDays").value=String(p.days); $("#planInterest").value=p.interest||"";
    buildPlan();
  });
  $$("[data-delplan]").forEach(b=>b.onclick=()=>{
    const plans=store.get("plans",[]); plans.splice(Number(b.dataset.delplan),1);
    store.set("plans",plans); renderSavedPlans();
  });
}

/* ---------- التهيئة ---------- */
function renderAll(){ renderRegions(); renderCats(); renderGrid(); }
function setTab(tab){
  state.tab=tab;
  $("#tabLandmarks").classList.toggle("active",tab==="landmarks");
  $("#tabHotels").classList.toggle("active",tab==="hotels");
  $("#tabPlan").classList.toggle("active",tab==="plan");
  $("#browseSection").classList.toggle("hidden",tab==="plan");
  $("#planSection").classList.toggle("hidden",tab!=="plan");
  if(tab!=="plan") renderAll();
}
async function init(){
  $$(".tab-ic[data-ic]").forEach(el=>el.innerHTML=ICONS[el.dataset.ic]||"");
  $(".search-ic").innerHTML=ICONS.search;
  /* الافتراضي فاتح دافئ دائماً (v1.1.0)؛ الليلي اختيار يدوي فقط بمفتاح جديد يعيد ضبط التلقائي السابق */
  const theme=store.get("themeV2","light")==="dark"?"dark":"light";
  document.documentElement.dataset.theme=theme;
  const themeBtn=$("#themeBtn");
  const paintTheme=()=>themeBtn.innerHTML=document.documentElement.dataset.theme==="dark"?ICONS.sun:ICONS.moon;
  paintTheme();
  themeBtn.onclick=()=>{
    const next=document.documentElement.dataset.theme==="dark"?"light":"dark";
    document.documentElement.dataset.theme=next; store.set("themeV2",next); paintTheme();
  };
  $("#notifyBtn").innerHTML=ICONS.bell;
  $("#notifyBtn").onclick=async()=>{
    if(!("Notification" in window)){ toast("التنبيهات غير مدعومة في هذا المتصفح"); return; }
    const perm=await Notification.requestPermission();
    if(perm==="granted"){
      store.set("notifyOptIn",true);
      new Notification("سياحة السعودية",{body:"فعّلت تنبيهات التطبيق على هذا الجهاز. التنبيهات الخارجية عند إغلاق التطبيق تحتاج خادم دفع لاحقاً.",icon:"icons/icon-192.png"});
      toast("فُعّلت التنبيهات داخل التطبيق على جهازك");
    } else toast("لم تُمنح صلاحية التنبيهات");
  };
  try{
    const [places, regions] = await Promise.all([
      fetch("data/places.json").then(r=>r.json()),
      fetch("data/regions.json").then(r=>r.json())
    ]);
    const override=store.get("adminOverride",null);
    state.data = override && override.landmarks ? override : places;
    state.regions = regions.regions||[];
    $("#dataVersion").textContent=`إصدار البيانات ${places.version||"1"} · آخر تحديث ${places.updatedAt||""} · ${regions.sourceNote||""}`;
  }catch(e){
    $("#grid").innerHTML=`<div class="empty"><h3>تعذر تحميل البيانات</h3><p>تحقق من الاتصال ثم حدّث الصفحة.</p></div>`;
    return;
  }
  const stats=store.get("stats",{visits:0,views:{}}); stats.visits=(stats.visits||0)+1; store.set("stats",stats);
  renderCounts(); renderAll(); updateHero();
  $("#planRegion").innerHTML=state.regions.map(r=>`<option ${r.name==="القصيم"?"selected":""}>${esc(r.name)}</option>`).join("");
  renderSavedPlans();

  $("#tabLandmarks").onclick=()=>setTab("landmarks");
  $("#tabHotels").onclick=()=>setTab("hotels");
  $("#tabPlan").onclick=()=>setTab("plan");
  let searchTimer;
  $("#searchInput").addEventListener("input",e=>{
    clearTimeout(searchTimer);
    searchTimer=setTimeout(()=>{
      state.query=e.target.value.trim();
      $("#searchClear").classList.toggle("hidden",!state.query);
      if(state.tab==="plan") setTab("landmarks"); else renderGrid();
    },160);
  });
  $("#searchClear").onclick=()=>{ $("#searchInput").value=""; state.query=""; $("#searchClear").classList.add("hidden"); renderGrid(); };
  $("#sortSelect").onchange=e=>{
    state.sort=e.target.value;
    if(state.sort==="nearest" && !state.userLoc) locate(true);
    renderGrid();
  };
  $("#locateBtn").onclick=()=>locate(false);
  $("#favFilterBtn").onclick=e=>{
    state.favOnly=!state.favOnly;
    e.currentTarget.setAttribute("aria-pressed",String(state.favOnly));
    renderGrid();
  };
  $("#viewGrid").onclick=()=>{ state.view="grid"; $("#viewGrid").classList.add("active"); $("#viewMap").classList.remove("active"); renderGrid(); };
  $("#viewMap").onclick=()=>{ state.view="map"; $("#viewMap").classList.add("active"); $("#viewGrid").classList.remove("active"); renderGrid(); };
  $("#mapZoomIn").onclick=()=>{ state.mapZoom=Math.min(4,state.mapZoom*1.4); renderGrid(); };
  $("#mapZoomOut").onclick=()=>{ state.mapZoom=Math.max(1,state.mapZoom/1.4); renderGrid(); };
  $("#resetFilters").onclick=()=>{
    state.region=""; state.cat=""; state.query=""; state.favOnly=false;
    $("#searchInput").value=""; $("#favFilterBtn").setAttribute("aria-pressed","false");
    renderAll(); updateHero();
  };
  $("#detail").addEventListener("click",e=>{ if(e.target.id==="detail") closeDetail(); });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") closeDetail(); });

  $("#planBuild").onclick=buildPlan;
  $("#planSave").onclick=()=>{
    if(!currentPlan) return;
    const plans=store.get("plans",[]); plans.unshift(currentPlan);
    store.set("plans",plans.slice(0,10)); renderSavedPlans(); toast("حُفظ المسار على جهازك");
  };
  $("#planShare").onclick=()=>{
    if(!currentPlan) return;
    const text=`مسار رحلتي إلى ${currentPlan.region} (${currentPlan.days} أيام) — سياحة السعودية\n`+
      currentPlan.planDays.map(d=>`اليوم ${d.day}: ${d.stops.map(s=>s.name).join(" ← ")}${d.hotel?` | إقامة: ${d.hotel.name}`:""}`).join("\n");
    shareText(text,location.href.split("#")[0]);
  };
  const appUrl=location.href.split("#")[0];
  const qr=$("#qrImg");
  qr.src="https://api.qrserver.com/v1/create-qr-code/?size=264x264&margin=8&data="+encodeURIComponent(appUrl);
  qr.onerror=()=>qr.classList.add("hidden");
  $("#shareBtn").onclick=()=>shareText("سياحة السعودية — معالم وفنادق المناطق الـ13 مع خريطة ومخطط رحلات",appUrl);
  $("#copyLinkBtn").onclick=async()=>{
    try{ await navigator.clipboard.writeText(appUrl); toast("نُسخ رابط التطبيق"); }
    catch{ toast(appUrl); }
  };

  let deferred=null;
  addEventListener("beforeinstallprompt",e=>{
    e.preventDefault(); deferred=e; $("#installBtn").classList.remove("hidden");
  });
  $("#installBtn").onclick=async()=>{
    if(!deferred) return;
    deferred.prompt(); await deferred.userChoice;
    deferred=null; $("#installBtn").classList.add("hidden");
  };
  if("serviceWorker" in navigator && location.protocol.startsWith("http")){
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
  const m=location.hash.match(/#\/place\/(.+)/);
  if(m) openDetail(decodeURIComponent(m[1]));
}
function locate(fromSort){
  if(!navigator.geolocation){ toast("تحديد الموقع غير مدعوم في هذا المتصفح"); return; }
  toast("جارٍ تحديد موقعك… يبقى على جهازك");
  navigator.geolocation.getCurrentPosition(pos=>{
    state.userLoc={lat:pos.coords.latitude,lng:pos.coords.longitude};
    store.set("userLoc",state.userLoc);
    const note=$("#locNote");
    note.classList.remove("hidden");
    note.textContent="حُدد موقعك على جهازك فقط، وتُعرض المسافات والأقرب أولاً عند اختيار فرز «الأقرب إليّ».";
    if(fromSort) state.sort="nearest";
    renderGrid();
  },()=>toast("تعذر تحديد الموقع — تحقق من صلاحية الموقع في المتصفح"),{timeout:10000});
}
document.addEventListener("DOMContentLoaded",init);
