"use strict";
/* رحّال السعودية — تطبيق مستقل. البيانات من data/places.json + data/regions.json
   المفضلة/التقييم/التعليقات/الخطط محلية على الجهاز في هذا الإصدار. */
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = {
  get(k, d){ try{ const v = localStorage.getItem("saudiTourism."+k); return v ? JSON.parse(v) : d; }catch{ return d; } },
  set(k, v){ try{ localStorage.setItem("saudiTourism."+k, JSON.stringify(v)); }catch{} }
};

/* ---------- طبقات الرجوع (v1.5.2) ----------
   كل طبقة مفتوحة (تفاصيل/دخول/لغة/تبويب/خريطة) تدفع حالة history،
   فزر رجوع الهاتف يغلق الطبقة العليا فقط ويرجع خطوة، ولا يخرج إلا من الرئيسية. */
const layerStack = [];
function pushLayer(name, onClose, url){
  layerStack.push({name, onClose});
  try{ history.pushState({rahhalLayer:name, depth:layerStack.length}, "", url || location.href); }catch(e){}
}
function requestCloseLayer(name){
  const top = layerStack[layerStack.length-1];
  if(top && top.name === name){ history.back(); return true; }
  return false;
}
function closeTopLayer(){
  const top = layerStack.pop();
  if(!top) return false;
  top.onClose();
  return true;
}
if(typeof addEventListener === "function"){
  addEventListener("popstate", ()=>{ closeTopLayer(); });
  document.addEventListener("keydown", e=>{
    if(e.key === "Escape" && layerStack.length){
      e.preventDefault(); e.stopPropagation(); history.back();
    }
  }, true);
}
if(typeof window !== "undefined"){
  window.RahhalLayers = { push:pushLayer, requestClose:requestCloseLayer,
    depth:()=>layerStack.length, top:()=>layerStack.length ? layerStack[layerStack.length-1].name : null };
  /* يستدعيه Android onBackPressed: true = أُغلقت طبقة، false = رئيسية فيخرج */
  window.__rahhalBack = ()=>{ if(layerStack.length){ history.back(); return true; } return false; };
}

/* ---------- اللغة (v1.3.0) ---------- */
let LANG = "ar";
const langInfo = () => LANGS.find(l=>l.code===LANG) || LANGS[0];
const isAr = () => LANG==="ar";
function t(key, vars){
  let str = (STRINGS[LANG] && STRINGS[LANG][key]) ?? STRINGS.ar[key] ?? key;
  if(vars) for(const k in vars) str = str.split("{"+k+"}").join(vars[k]);
  return str;
}
const pName = p => isAr() ? p.name : (p.nameEn || p.name);
const pCity = p => isAr() ? (p.city||"") : (p.cityEn || p.city || "");
const pRegion = p => isAr() ? (p.region||"") : (p.regionEn || p.region || "");
const pSummary = p => isAr() ? (p.summary||"") : (p.summaryEn || p.summary || "");
const regionName = r => !r ? "" : (typeof r==="string" ? (isAr()?r:((state.regions.find(x=>x.name===r)||{}).nameEn||r)) : (isAr()?r.name:(r.nameEn||r.name)));
const CAT_LABEL_KEYS = {"":"catAll","تراث":"catHeritage","طبيعة":"catNature","ساحل":"catCoast","جبال":"catMountain","مدينة":"catCity","ديني":"catReligious"};
const CATEGORY_KEYS = {"طبيعي":"categoryNatural","أثري":"categoryArchaeological","ثقافي":"categoryCultural","ساحلي":"categoryCoastal","ديني":"categoryReligious"};
const categoryLabel = p => p.category ? t(CATEGORY_KEYS[p.category]||"catHeritage") : "";
const amenityLabel = a => isAr() ? a : (AMENITY_EN[a] || a);
const sourceLabel = name => (!isAr() && /الموقع الرسمي/.test(name||"")) ? t("officialWebsite") : name;
const normSearch = str => String(str||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[ً-ٰٟ]/g,"").trim();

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
  palm:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22c0-6 .5-10 2-14M14 8C11 4 6 3 3 5c3 2 7 3 11 3zm0 0c1-4 5-6 8-5-1 3-4 5-8 5zm0 0c-1-4-4-6-7-6 1 3 4 5 7 6z"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15m-6-7 7 7-7 7"/></svg>',
  share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="6" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="m8.3 10.8 7.4-3.6m-7.4 6 7.4 3.6"/></svg>',
  sound:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l5 4V6l-5 4zM15.5 9.5a4 4 0 0 1 0 5m2.5-8a8 8 0 0 1 0 11"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4.5 12.5 5 5 10-11"/></svg>',
  directions:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8z"/></svg>',
  book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 4h13a1 1 0 0 1 1 1v15H6a1 1 0 0 1-1-1zM5 17a1 1 0 0 1 1-1h13"/></svg>',
  history:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 12a8 8 0 1 1 2.3 5.7M4 12V6m0 6h6M12 8v4l3 2"/></svg>',
  gem:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 4h10l3 5-8 11L4 9zM4 9h16M12 20 8.5 9 12 4l3.5 5z"/></svg>',
  facts:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/></svg>',
  star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3.5 2.7 5.4 6 .9-4.3 4.2 1 5.9-5.4-2.8-5.4 2.8 1-5.9L3.3 9.8l6-.9z"/></svg>'
};
const CATS = [
  {key:"", labelKey:"catAll", ic:"all"},
  {key:"تراث", labelKey:"catHeritage", ic:"heritage"},
  {key:"طبيعة", labelKey:"catNature", ic:"nature"},
  {key:"ساحل", labelKey:"catCoast", ic:"coast"},
  {key:"جبال", labelKey:"catMountain", ic:"mountain"},
  {key:"مدينة", labelKey:"catCity", ic:"city"},
  {key:"ديني", labelKey:"catReligious", ic:"religious"}
];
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
const fmtDist = km => km==null ? "" : km<1 ? t("metres",{n:Math.round(km*1000)}) : t("km",{n:km<100?km.toFixed(1):Math.round(km)});
const fmtNum = n => n==null ? "—" : Number(n).toLocaleString(langInfo().locale);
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
  if(im && im.url) return `<img src="${esc(imgUrl(im))}" alt="${esc(pName(p))}" loading="lazy" decoding="async" onerror="this.parentElement.innerHTML=window.__pattern('${esc(p.id)}')">`;
  return patternHTML(p);
}
function patternHTML(p){
  const ic = state.tab==="hotels" ? "hotel" : (CATS.find(c=>c.key===catKey(p))||{}).ic || "palm";
  return `<div class="pattern"><div><div class="p-ic">${ICONS[ic]||ICONS.palm}</div><b>${esc(pName(p))}</b><span>${esc(pCity(p))} · ${esc(pRegion(p))}</span></div></div>`;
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
  const isHotel = state.data.hotels.some(h=>h.id===p.id);
  const hay = normSearch([p.name,p.nameEn,p.city,p.cityEn,p.region,p.regionEn,p.category,categoryLabel(p),
    p.summary,p.summaryEn,p.description,(p.amenities||[]).join(" "),
    (p.amenities||[]).map(a=>AMENITY_EN[a]||"").join(" "),
    CAT_SEARCH_WORDS[catKey(p)]||"", isHotel?"فندق hotel hôtel resort منتجع":"معلم landmark site"].join(" "));
  const terms = normSearch(q).split(/\s+/).filter(Boolean);
  return terms.every(term => hay.includes(term) ||
    normSearch(SEARCH_SYNONYMS[term]||"").split(" ").some(syn=>syn && hay.includes(syn)));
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
  else if(state.sort==="rated") withDist.sort((a,b)=>((r[b.id]||0)-(r[a.id]||0)) || pName(a).localeCompare(pName(b),langInfo().locale));
  else if(state.sort==="alpha") withDist.sort((a,b)=>pName(a).localeCompare(pName(b),langInfo().locale));
  else { // الافتراضي: مكة أولاً ثم ترتيب المناطق المنطقي، والصورة أولاً داخل المنطقة
    const order = {}; state.regions.forEach((x,i)=>order[x.name]=i);
    withDist.sort((a,b)=>((order[a.region]??99)-(order[b.region]??99)) || ((b.images?.length?1:0)-(a.images?.length?1:0)));
  }
  return withDist;
}

/* ---------- العرض ---------- */
function renderCounts(){
  $("#countLandmarks").textContent = state.data.landmarks.length;
  $("#countHotels").textContent = state.data.hotels.length;
  $("#heroStats").innerHTML =
    `<span class="stat-line">${esc(t("stats",{lm:state.data.landmarks.length,ht:state.data.hotels.length}))}</span>`;
}
function renderRegions(){
  const strip = $("#regionStrip");
  strip.innerHTML = `<button class="region-pill ${!state.region?"active":""}" data-region="" type="button">${esc(t("allKingdom"))}</button>` +
    state.regions.map(r=>`<button class="region-pill ${state.region===r.name?"active":""}" data-region="${esc(r.name)}" type="button">${esc(regionName(r))}</button>`).join("");
  $$(".region-pill", strip).forEach(b=>b.onclick=()=>{ state.region=b.dataset.region; renderAll(); updateHero(); });
  const card = $("#regionCard");
  const r = state.regions.find(x=>x.name===state.region);
  if(!r){ card.classList.add("hidden"); return; }
  const lm = state.data.landmarks.filter(p=>p.region===r.name).length;
  const ht = state.data.hotels.filter(p=>p.region===r.name).length;
  card.classList.remove("hidden");
  card.innerHTML = `<div class="region-head"><div><h2>${esc(t("regionPrefix",{region:regionName(r)}))}</h2>
    <p class="region-tag">${esc(isAr()?(r.tagline||""):(r.taglineEn||r.tagline||""))} · ${esc(t("capital"))} ${esc(isAr()?r.capital:(r.capitalEn||r.capital))} · ${esc(t("inApp",{lm,ht}))}</p></div>
    <button class="btn ghost small" id="regionMore" type="button" aria-expanded="false">${esc(t("details"))}</button></div>
    <div class="region-more hidden" id="regionMoreBody">
    <p>${esc(isAr()?(r.about||""):(r.aboutEn||r.about||""))}</p>
    <div class="region-facts">
      <span class="fact">${esc(t("capital"))}: <b>${esc(isAr()?r.capital:(r.capitalEn||r.capital))}</b></span>
      <span class="fact">${esc(t("area"))}: <b>${esc(t("areaVal",{n:fmtNum(r.areaKm2)}))}</b></span>
      <span class="fact">${esc(t("population"))}: <b>${esc(t("populationVal",{n:fmtNum(r.population2022)}))}</b></span>
      <span class="fact">${esc(t("inAppFact"))}: <b>${esc(t("inAppFactVal",{lm,ht}))}</b></span>
    </div>
    <div class="highlight-chips">${((isAr()?r.highlights:r.highlightsEn)||r.highlights||[]).map(h=>`<span>${esc(h)}</span>`).join("")}</div></div>`;
  const moreBtn=$("#regionMore",card);
  moreBtn.onclick=()=>{
    const body=$("#regionMoreBody",card), open=body.classList.toggle("hidden")===false;
    moreBtn.textContent=open?t("hide"):t("details");
    moreBtn.setAttribute("aria-expanded",String(open));
  };
}
function renderCats(){
  const wrap = $("#catChips");
  wrap.innerHTML = CATS.map(c=>`<button class="chip ${state.cat===c.key?"active":""}" data-cat="${c.key}" type="button"><span class="tab-ic">${ICONS[c.ic]}</span>${esc(t(c.labelKey))}</button>`).join("");
  wrap.style.display = state.tab==="hotels" ? "none" : "";
  $$(".chip", wrap).forEach(b=>b.onclick=()=>{ state.cat=b.dataset.cat; renderAll(); });
}
function cardHTML(p){
  const isHotel = state.tab==="hotels";
  const fav = favs().has(p.id), vis = visited().has(p.id), myRate = ratings()[p.id];
  const price = isHotel
    ? (p.pricePerNight ? `<span class="price">${esc(t("priceNight",{price:fmtNum(p.pricePerNight),currency:isAr()?(p.currency||t("currencySAR")):t("currencySAR")}))}</span>` : `<span class="price">${esc(t("priceContact"))}</span>`)
    : `<span class="dist">${esc(categoryLabel(p))}</span>`;
  return `<article class="card" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(pName(p))}">
    <div class="card-media">${mediaHTML(p)}
      <div class="card-badges"><span class="badge">${esc(pRegion(p))}</span></div>
      <button class="fav-btn ${fav?"on":""}" data-fav="${esc(p.id)}" type="button" aria-label="${esc(t("favLabel"))}">${ICONS.heart}</button>
    </div>
    <div class="card-body">
      <h3>${esc(pName(p))}</h3>
      <div class="card-meta"><span>${esc(pCity(p))}</span>${p.stars?`<span class="stars">${"★".repeat(p.stars)}</span>`:""}${p._dist!=null?`<span class="dist">${esc(t("away",{d:fmtDist(p._dist)}))}</span>`:""}${vis?`<span class="visited-tag">${esc(t("visitedTag"))}</span>`:""}${myRate?`<span class="stars">${"★".repeat(myRate)}</span>`:""}</div>
      <p class="card-sum">${esc(pSummary(p))}</p>
      <div class="card-foot">${price}<span class="card-go" aria-hidden="true">${langInfo().dir==="rtl"?"←":"→"}</span></div>
    </div></article>`;
}
function renderGrid(){
  const list = currentList();
  const grid = $("#grid");
  $("#mapWrap").classList.toggle("hidden", state.view!=="map");
  grid.classList.toggle("hidden", state.view==="map");
  $("#emptyState").classList.toggle("hidden", list.length>0);
  $("#resultsNote").textContent = list.length
    ? `${t(state.tab==="hotels"?"resultsHotels":"resultsLandmarks",{n:list.length})} ${state.region?t("resultsInRegion",{region:regionName(state.region)}):t("resultsInKingdom")}${state.query?" "+t("resultsForQuery",{q:state.query}):""}`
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
  toast(f.has(id) ? t("favAdded") : t("favRemoved"));
}
/* خريطة تخطيطية مدمجة: إسقاط إحداثيات حقيقي على مخطط تقريبي للمملكة، تعمل دون اتصال */
const SAUDI_OUTLINE = [[34.6,29.2],[38.8,32.0],[42.0,31.9],[46.6,29.1],[48.8,28.4],[50.8,26.6],[51.6,24.6],[55.7,24.2],[55.0,22.5],[52.0,19.0],[48.9,18.9],[45.0,17.2],[42.6,16.4],[41.8,17.6],[40.0,20.3],[38.8,24.0],[36.6,26.3],[34.9,28.3]];
function renderMap(list){
  const stage = $("#mapStage");
  $("#mapTitle").textContent = t(state.tab==="hotels" ? "mapHotels" : "mapLandmarks");
  const W=900,H=620, lng0=33.5,lng1=56.5,lat0=15.5,lat1=33.0;
  const X=lng=>(lng-lng0)/(lng1-lng0)*W, Y=lat=>H-(lat-lat0)/(lat1-lat0)*H;
  const z=state.mapZoom, cx=W/2, cy=H/2;
  const outline = SAUDI_OUTLINE.map(([lng,lat],i)=>(i?"L":"M")+X(lng).toFixed(1)+" "+Y(lat).toFixed(1)).join(" ")+" Z";
  const pins = list.filter(p=>p.lat&&p.lng).map(p=>`
    <g class="map-pin" data-id="${esc(p.id)}" transform="translate(${X(p.lng).toFixed(1)},${Y(p.lat).toFixed(1)})">
      <circle r="${7/z+3}" fill="${state.tab==="hotels"?"#12a594":"#c9973f"}"/>
      <text y="${-12/z-4}" text-anchor="middle" font-size="${12/z+3}">${esc(pCity(p)||pName(p))}</text>
    </g>`).join("");
  const me = state.userLoc ? `<g transform="translate(${X(state.userLoc.lng)},${Y(state.userLoc.lat)})"><circle r="${9/z+3}" fill="#d6455b" stroke="#fff" stroke-width="2"/><text y="${-14/z-4}" text-anchor="middle" font-size="${12/z+3}" font-weight="700">${esc(t("legendMe"))}</text></g>` : "";
  const regionLabels = state.regions.map(r=>`<text x="${X(r.lng)}" y="${Y(r.lat)}" text-anchor="middle" font-size="${13/z+3}" fill="rgba(74,44,20,.45)" font-weight="700">${esc(regionName(r))}</text>`).join("");
  stage.innerHTML = `<svg viewBox="${cx-W/2/z} ${cy-H/2/z} ${W/z} ${H/z}" role="img" aria-label="${esc(t("mapAria"))}">
    <path d="${outline}" fill="rgba(201,151,63,.20)" stroke="#a97c2f" stroke-width="${2/z+0.6}"/>
    ${regionLabels}${pins}${me}</svg>`;
  $$(".map-pin", stage).forEach(g=>g.onclick=()=>openDetail(g.dataset.id));
}

/* ---------- التفاصيل ---------- */
let detailState = {place:null, img:0};
function openDetail(id){
  const p = [...state.data.landmarks, ...state.data.hotels].find(x=>x.id===id);
  if(!p) return;
  const prev = (!$("#detail").classList.contains("hidden") && detailState.place) ? detailState.place : null;
  detailState = {place:p, img:0};
  pushLayer("detail", ()=>{
    if(prev){ detailState = {place:prev, img:0}; renderDetail(); $("#detail").scrollTop = 0; }
    else { $("#detail").classList.add("hidden"); document.body.style.overflow=""; renderGrid(); }
  }, "#/place/"+id);
  renderDetail();
  $("#detail").classList.remove("hidden");
  document.body.style.overflow="hidden";
  const stats = store.get("stats",{visits:0,views:{}});
  stats.views[id]=(stats.views[id]||0)+1; store.set("stats",stats);
}
function closeDetail(){
  if(requestCloseLayer("detail")) return;
  $("#detail").classList.add("hidden"); document.body.style.overflow="";
  renderGrid();
}
function detailSection(icon, title, body){
  if(!body) return "";
  return `<section class="detail-section"><h3><span class="detail-sec-ic">${ICONS[icon]||ICONS.palm}</span>${title}</h3>${body}</section>`;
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
  const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
  const rooms = (p.rooms||[]).filter(r=>r.name);
  const distMe = state.userLoc ? haversine(state.userLoc.lat,state.userLoc.lng,p.lat,p.lng) : null;
  const priceLine = isHotel
    ? (p.pricePerNight ? `${esc(t("priceNight",{price:fmtNum(p.pricePerNight),currency:isAr()?(p.currency||t("currencySAR")):t("currencySAR")}))}${p.priceDate?` · ${esc(t("priceVerified",{date:p.priceDate}))}`:""}` : esc(t("priceContactHotel")))
    : "";
  const hotelBody = isHotel ? `
      <p class="detail-price">${priceLine}</p>
      ${(p.amenities||[]).length?`<div class="amenities">${p.amenities.map(a=>`<span>${esc(amenityLabel(a))}</span>`).join("")}</div>`:""}
      ${rooms.length?`<table class="rooms"><tr><th>${esc(t("roomType"))}</th><th>${esc(t("roomCapacity"))}</th><th>${esc(t("roomPrice"))}</th><th>${esc(t("roomStatus"))}</th></tr>
        ${rooms.map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(r.capacity||"—")}</td><td>${r.price?fmtNum(r.price)+" "+esc(t("currencySAR")):esc(t("atContact"))}</td><td>${esc(t(r.status==="booked"?"roomBooked":"roomAvailable"))}</td></tr>`).join("")}</table>`:""}` : "";
  const nearBody = `
      <div class="near-grid">
        ${nearLand?`<a class="near-card" href="#" data-open="${esc(nearLand.place.id)}"><span class="near-kind">${esc(t("nearestLandmark"))}</span><b>${esc(pName(nearLand.place))}</b><span>${esc(pCity(nearLand.place))} · ${fmtDist(nearLand.km)}</span></a>`:""}
        ${nearHotel && nearHotel.place.id!==p.id?`<a class="near-card" href="#" data-open="${esc(nearHotel.place.id)}"><span class="near-kind">${esc(t("nearestHotel"))}</span><b>${esc(pName(nearHotel.place))}</b><span>${esc(pCity(nearHotel.place))} · ${fmtDist(nearHotel.km)}</span></a>`:""}
      </div>
      ${p.coordNote?`<p class="coord-note">${esc(isAr()?t("coordNote",{note:p.coordNote}):t("coordNoteGeneric"))}</p>`:""}`;
  $("#detailSheet").innerHTML = `
    <div class="detail-topbar">
      <button class="detail-back" id="detailBack" type="button"><span class="tab-ic">${ICONS.back}</span>${esc(t("back"))}</button>
      <span class="detail-topbar-title">${esc(pName(p))}</span>
      <button class="detail-fav-top ${fav?"on":""}" id="dFavTop" type="button" aria-label="${esc(t("favLabel"))}" aria-pressed="${fav}">${ICONS.heart}</button>
    </div>
    <div class="detail-hero">
      ${im?`<img src="${esc(imgUrl(im,1400))}" alt="${esc(pName(p))}" onerror="this.outerHTML=window.__pattern('${esc(p.id)}')">`:patternHTML(p)}
      <div class="detail-hero-shade"></div>
      <button class="detail-close" id="detailClose" type="button" aria-label="${esc(t("close"))}">×</button>
      ${images.length>1?`<span class="gal-count">${detailState.img+1} / ${images.length}</span>
        <button class="gal-btn gal-prev" id="galPrev" type="button" aria-label="${esc(t("photoPrev"))}">›</button>
        <button class="gal-btn gal-next" id="galNext" type="button" aria-label="${esc(t("photoNext"))}">‹</button>`:""}
      <div class="detail-hero-title">
        <div class="detail-meta detail-meta-light">
          <span class="meta-pill">${ICONS.pin}${esc(pCity(p))} · ${esc(t("regionPrefix",{region:pRegion(p)}))}</span>
          ${p.category?`<span class="meta-pill">${esc(categoryLabel(p))}</span>`:""}
          ${isHotel?`<span class="meta-pill">${esc(t("hotelWord"))}</span>`:""}
          ${p.stars?`<span class="meta-pill stars">${"★".repeat(p.stars)}</span>`:""}
          ${distMe!=null?`<span class="meta-pill">${esc(t("awayFromYou",{d:fmtDist(distMe)}))}</span>`:""}
        </div>
        <h2>${esc(pName(p))}</h2>${!isAr()?`<p class="detail-name-ar" dir="rtl" lang="ar">${esc(p.name)}</p>`:""}
      </div>
    </div>
    ${images.length>1?`<div class="gallery-thumbs" aria-label="${esc(t("galleryLabel"))}">${images.map((g,i)=>`
      <button type="button" class="gallery-thumb ${i===detailState.img?"active":""}" data-thumb="${i}" aria-label="${esc(t("showPhoto",{n:i+1}))}">
        <img src="${esc(imgUrl(g,240))}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>`:""}
    <div class="detail-body">
      ${pSummary(p)?`<p class="detail-intro">${esc(pSummary(p))}</p>`:""}
      <div class="detail-actions">
        <a class="btn teal detail-loc-btn" href="${mapUrl}" target="_blank" rel="noopener"><span class="tab-ic">${ICONS.pin}</span>${esc(t("location"))}</a>
        <a class="btn gold" href="${dirUrl}" target="_blank" rel="noopener"><span class="tab-ic">${ICONS.directions}</span>${esc(t("directions"))}</a>
        ${isHotel && p.officialUrl?`<a class="btn gold" href="${esc(p.officialUrl)}" target="_blank" rel="noopener">${esc(t("bookOfficial"))}</a>`:""}
        ${isHotel && !p.officialUrl?`<a class="btn gold" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pName(p)+" "+pCity(p))}" target="_blank" rel="noopener">${esc(t("contactMaps"))}</a>`:""}
        <button class="btn ghost" id="dFav" type="button" aria-pressed="${fav}"><span class="tab-ic">${ICONS.heart}</span>${esc(t(fav?"inMyFavs":"favorite"))}</button>
        <button class="btn ghost ${vis?"on":""}" id="dVisited" type="button" aria-pressed="${vis}"><span class="tab-ic">${ICONS.check}</span>${esc(t(vis?"visitedYes":"visitedQ"))}</button>
        <button class="btn ghost" id="dSpeak" type="button"><span class="tab-ic">${ICONS.sound}</span>${esc(t("listen"))}</button>
        <button class="btn ghost" id="dShare" type="button"><span class="tab-ic">${ICONS.share}</span>${esc(t("share"))}</button>
      </div>
      <div class="audio-wrap hidden" id="dAudioWrap"><audio id="dAudio" preload="none" src="audio/${esc(p.id)}${isAr()?"":".en"}.mp3"></audio>
        <input type="range" id="dAudioSeek" min="0" max="100" value="0" aria-label="audio progress">
        <span id="dAudioTime">0:00</span></div>
      ${isAr()
        ? detailSection("book", t(isHotel?"aboutHotel":"aboutPlace"), p.description?`<p>${esc(p.description)}</p>`:"") +
          detailSection("history", t("history"), p.history?`<p>${esc(p.history)}</p>`:"") +
          detailSection("gem", t("importance"), p.importance?`<p>${esc(p.importance)}</p>`:"") +
          detailSection("facts", t("quickFacts"), (p.facts||[]).length?`<div class="facts-grid">${p.facts.map(f=>`<span class="fact">${esc(f)}</span>`).join("")}</div>`:"")
        : detailSection("book", t(isHotel?"aboutHotel":"aboutPlace"),
            `<p>${esc(pSummary(p))}</p>${t("longContentNote")?`<p class="muted-note">${esc(t("longContentNote"))}</p>`:""}`)}
      ${detailSection("hotel", t("amenitiesRooms"), hotelBody)}
      ${detailSection("pin", t("locationAround"), nearBody)}
      ${detailSection("star", t("rateExperience"), `
        <div class="rate-row" id="rateRow">${[1,2,3,4,5].map(n=>`<button class="rate-star ${n<=myRate?"on":""}" data-rate="${n}" type="button" aria-label="${esc(t("starsLabel",{n}))}">★</button>`).join("")}
        <span class="rate-note">${esc(myRate?t("ratedByYou",{n:myRate}):t("ratePrompt"))}</span></div>
        <div id="commentList">${myComments.length?myComments.map(c=>`<div class="comment"><b>${esc(c.name)}</b> <small>${esc(c.date)}</small><div>${esc(c.text)}</div></div>`).join(""):`<p class="muted-note">${esc(t("noComments"))}</p>`}</div>
        <form class="comment-form" id="commentForm">
          <input type="text" id="commentName" placeholder="${esc(t("yourName"))}" maxlength="40">
          <textarea id="commentText" rows="3" placeholder="${esc(t("commentPh"))}" maxlength="600" required></textarea>
          <button class="btn gold" type="submit">${esc(t("publishDevice"))}</button>
        </form>`)}
      <div class="sources"><h4>${esc(t("sources"))}</h4><div class="source-chips">
        ${(p.sources||[]).map(s=>s.url?`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(sourceLabel(s.name))}</a>`:`<span>${esc(sourceLabel(s.name))}</span>`).join("")}
        ${images.map(i=>`<a href="${esc(i.sourcePage||i.url)}" target="_blank" rel="noopener">${esc(t("photoCredit",{author:i.author||"Wikimedia Commons"}))}${i.license?" · "+esc(i.license):""}</a>`).join("")}
        ${!images.length?`<span>${esc(t("noLicensedPhoto"))}</span>`:""}
      </div></div>
    </div>`;
  $("#detailClose").onclick = closeDetail;
  $("#detailBack").onclick = closeDetail;
  const prev=$("#galPrev"), next=$("#galNext");
  if(prev) prev.onclick=()=>{ detailState.img=(detailState.img-1+images.length)%images.length; renderDetail(); };
  if(next) next.onclick=()=>{ detailState.img=(detailState.img+1)%images.length; renderDetail(); };
  $$("[data-thumb]").forEach(b=>b.onclick=()=>{ detailState.img=Number(b.dataset.thumb); renderDetail(); });
  let touchX=null;
  const hero=$(".detail-hero");
  hero.addEventListener("touchstart",e=>touchX=e.touches[0].clientX,{passive:true});
  hero.addEventListener("touchend",e=>{
    if(touchX==null||images.length<2) return;
    const dx=e.changedTouches[0].clientX-touchX;
    if(Math.abs(dx)>45){ detailState.img=(detailState.img+(dx>0?-1:1)+images.length)%images.length; renderDetail(); }
    touchX=null;
  },{passive:true});
  const onFav=()=>{ toggleFav(p.id); renderDetail(); };
  $("#dFav").onclick=onFav;
  $("#dFavTop").onclick=onFav;
  $("#dVisited").onclick=()=>{
    const v=visited(); v.has(p.id)?v.delete(p.id):v.add(p.id);
    store.set("visited",[...v]); renderDetail();
    toast(t(v.has(p.id)?"visitSaved":"visitRemoved"));
  };
  $("#dSpeak").onclick=()=>toggleAudio(p);
  $("#dShare").onclick=()=>shareText(`${pName(p)} — ${pCity(p)}, ${t("regionPrefix",{region:pRegion(p)})}\n${pSummary(p)}`, location.href);
  $$("[data-open]").forEach(a=>a.onclick=e=>{ e.preventDefault(); openDetail(a.dataset.open); $("#detail").scrollTop=0; });
  $$(".rate-star").forEach(b=>b.onclick=()=>{
    const r=ratings(); r[p.id]=Number(b.dataset.rate); store.set("ratings",r); renderDetail();
  });
  $("#commentForm").onsubmit=e=>{
    e.preventDefault();
    const text=$("#commentText").value.trim(); if(!text) return;
    const all=comments(); (all[p.id]=all[p.id]||[]).unshift({
      name:$("#commentName").value.trim()||t("visitor"), text,
      date:new Date().toLocaleDateString(langInfo().locale)});
    store.set("comments",all); renderDetail(); toast(t("commentSaved"));
  };
}
let currentAudio=null;
function toggleAudio(p){
  const wrap=$("#dAudioWrap"), audio=$("#dAudio"), seek=$("#dAudioSeek"), time=$("#dAudioTime"), btn=$("#dSpeak");
  if(!audio){ speak(p); return; }
  if(currentAudio && currentAudio!==audio){ currentAudio.pause(); }
  currentAudio=audio;
  const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
  audio.ontimeupdate=()=>{ if(audio.duration){ seek.value=Math.round(audio.currentTime/audio.duration*100); time.textContent=fmt(audio.currentTime)+" / "+fmt(audio.duration); } };
  seek.oninput=()=>{ if(audio.duration) audio.currentTime=seek.value/100*audio.duration; };
  audio.onended=()=>{ btn.innerHTML=`<span class="tab-ic">${ICONS.sound}</span>${esc(t("listen"))}`; };
  audio.onerror=()=>{ wrap.classList.add("hidden"); speak(p); };
  if(audio.paused){
    wrap.classList.remove("hidden");
    audio.play().then(()=>{ btn.innerHTML=`<span class="tab-ic">${ICONS.sound}</span>❚❚`; })
      .catch(()=>{ wrap.classList.add("hidden"); speak(p); });
  } else {
    audio.pause();
    btn.innerHTML=`<span class="tab-ic">${ICONS.sound}</span>${esc(t("listen"))}`;
  }
}
function speak(p){
  if(!("speechSynthesis" in window)){ toast(t("speechUnsupported")); return; }
  speechSynthesis.cancel();
  const text=isAr() ? [p.name,p.summary,p.description,p.history].filter(Boolean).join(". ")
                    : [pName(p),pSummary(p)].filter(Boolean).join(". ");
  const u=new SpeechSynthesisUtterance(text);
  u.lang={ar:"ar-SA",en:"en-US",fr:"fr-FR",es:"es-ES",ur:"ur-PK",zh:"zh-CN"}[state.lang]||"en-US"; u.rate=.95;
  const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith(u.lang.slice(0,2)));
  if(v) u.voice=v;
  speechSynthesis.speak(u);
  toast(t(v?"speaking":"speakingDefault"));
}
async function shareText(text,url){
  try{
    if(navigator.share){ await navigator.share({title:t("appName"),text,url}); return; }
    throw 0;
  }catch{
    try{ await navigator.clipboard.writeText(text+"\n"+url); toast(t("copiedTextLink")); }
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
    if(p) $("#heroPlace").textContent=`${pName(p)} · ${pCity(p)} — ${t("regionPrefix",{region:pRegion(p)})}`;
    i++;
  };
  show();
  state.heroTimer=setInterval(show,6000);
  const r=state.regions.find(x=>x.name===state.region);
  $("#heroTitle").textContent=r?t("heroTitleRegion",{region:regionName(r)}):t("heroTitle");
}

/* ---------- مخطط الرحلات ---------- */
let currentPlan=null;
function buildPlan(){
  const region=$("#planRegion").value, days=Number($("#planDays").value), interest=$("#planInterest").value;
  let pool=state.data.landmarks.filter(p=>p.region===region && (!interest || catKey(p)===interest));
  if(pool.length<days) pool=state.data.landmarks.filter(p=>p.region===region);
  if(!pool.length){ $("#planResult").innerHTML=`<p>${esc(t("planEmpty",{region:regionName(region)}))}</p>`; return; }
  pool=[...pool].sort((a,b)=>((b.images?.length?1:0)-(a.images?.length?1:0)));
  const perDay=Math.max(1,Math.min(3,Math.ceil(pool.length/days)));
  const chosen=pool.slice(0,perDay*days);
  const times=[t("morning"),t("noon"),t("afternoon")];
  const planDays=[];
  for(let d=0;d<days;d++){
    const stops=chosen.slice(d*perDay,(d+1)*perDay);
    if(!stops.length) break;
    const hotel=nearestOf(stops[0],state.data.hotels.filter(h=>h.region===region))||nearestOf(stops[0],state.data.hotels);
    planDays.push({day:d+1,stops:stops.map((s,i)=>({id:s.id,name:s.name,nameEn:s.nameEn,city:s.city,cityEn:s.cityEn,time:times[i]||t("evening")})),
      hotel:hotel?{id:hotel.place.id,name:hotel.place.name,nameEn:hotel.place.nameEn,km:Math.round(hotel.km)}:null});
  }
  currentPlan={region,days,interest,created:new Date().toLocaleDateString(langInfo().locale),planDays};
  $("#planResult").innerHTML=planDays.map(d=>`<div class="day-block"><h3>${esc(t("dayIn",{d:d.day,region:regionName(region)}))}</h3>
    ${d.stops.map(s=>`<div class="day-stop"><span class="stop-time">${esc(s.time)}</span><a href="#" data-open="${esc(s.id)}">${esc(isAr()?s.name:(s.nameEn||s.name))}</a><span style="color:var(--muted)">${esc(isAr()?(s.city||""):(s.cityEn||s.city||""))}</span></div>`).join("")}
    ${d.hotel?`<div class="day-stop"><span class="stop-time">${esc(t("stay"))}</span><a href="#" data-open="${esc(d.hotel.id)}">${esc(isAr()?d.hotel.name:(d.hotel.nameEn||d.hotel.name))}</a><span style="color:var(--muted)">${esc(t("nearestHotelKm",{km:d.hotel.km}))}</span></div>`:""}
    </div>`).join("")+
    `<p style="color:var(--muted)">${esc(t("planNote"))}</p>`;
  $("#planActions").classList.remove("hidden");
  $$("#planResult [data-open]").forEach(a=>a.onclick=e=>{e.preventDefault();openDetail(a.dataset.open);});
}
function renderSavedPlans(){
  const plans=store.get("plans",[]);
  $("#savedPlans").innerHTML=plans.length?`<h3>${esc(t("savedPlans"))}</h3>`+plans.map((p,i)=>
    `<div class="saved-plan"><span><b>${esc(regionName(p.region))}</b> · ${p.days} ${esc(t(p.days>1?"daysWord":"dayWord"))} · ${esc(p.created)}</span>
     <span><button class="btn ghost small" data-plan="${i}" type="button">${esc(t("view"))}</button>
     <button class="btn ghost small" data-delplan="${i}" type="button">${esc(t("delete"))}</button></span></div>`).join(""):"";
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

/* ---------- تطبيق اللغة ---------- */
function applyStaticLang(){
  const info=langInfo();
  document.documentElement.lang=LANG;
  document.documentElement.dir=info.dir;
  document.title=t("title");
  $("#brandText").innerHTML=t("brand");
  $$("[data-i18n]").forEach(el=>{ el.textContent=t(el.dataset.i18n); });
  const search=$("#searchInput");
  search.placeholder=t("searchPh"); search.setAttribute("aria-label",t("searchLabel"));
  $("#searchClear").setAttribute("aria-label",t("clearSearch"));
  $("#themeBtn").setAttribute("aria-label",t("themeLabel")); $("#themeBtn").title=t("themeLabel");
  $("#notifyBtn").setAttribute("aria-label",t("notifyLabel")); $("#notifyBtn").title=t("notifyLabel");
  $("#langBtn").setAttribute("aria-label",t("langLabel")); $("#langBtn").title=t("langLabel");
  $("#langCurrent").textContent=info.short;
  $("#mainTabs").setAttribute("aria-label",t("sectionsLabel"));
  $("#regionStrip").setAttribute("aria-label",t("regionsLabel"));
  $("#catChips").setAttribute("aria-label",t("catsLabel"));
  $("#sortSelect").setAttribute("aria-label",t("sortLabel"));
  $("#viewToggle").setAttribute("aria-label",t("viewLabel"));
  $("#mapZoomIn").setAttribute("aria-label",t("zoomIn"));
  $("#mapZoomOut").setAttribute("aria-label",t("zoomOut"));
  $("#footerAbout").innerHTML=t("footerAbout");
  $("#footerFine").textContent=t("footerFine");
  $("#qrImg").alt=t("qrAlt");
  $("#detail").setAttribute("aria-label",t("detailAria"));
  $("#mapTitle").textContent=t(state.tab==="hotels"?"mapHotels":"mapLandmarks");
  $$("#langMenu .lang-item").forEach(b=>{
    b.classList.toggle("active",b.dataset.lang===LANG);
    b.setAttribute("aria-checked",String(b.dataset.lang===LANG));
  });
}
function renderPlanRegionOptions(){
  const sel=$("#planRegion"); if(!sel || !state.regions.length) return;
  const cur=sel.value;
  sel.innerHTML=state.regions.map(r=>`<option value="${esc(r.name)}" ${r.name===(cur||"القصيم")?"selected":""}>${esc(regionName(r))}</option>`).join("");
}
function renderDataVersion(){
  const el=$("#dataVersion"); if(!el || !state.dataVersion) return;
  el.textContent=t("dataVersion",{v:state.dataVersion.version,date:state.dataVersion.updatedAt,
    note:isAr()?state.dataVersion.note:(state.dataVersion.noteEn||state.dataVersion.note)});
}
function setLang(code){
  if(!LANGS.some(l=>l.code===code)) code="ar";
  LANG=code; store.set("lang",code);
  applyStaticLang();
  if(state.data.landmarks.length){
    renderCounts(); renderAll(); updateHero(); renderPlanRegionOptions(); renderSavedPlans(); renderDataVersion();
    if(currentPlan && !$("#planActions").classList.contains("hidden")) buildPlan();
    if(detailState.place && !$("#detail").classList.contains("hidden")) renderDetail();
  }
}
function initLang(){
  LANG=store.get("lang","ar");
  if(!LANGS.some(l=>l.code===LANG)) LANG="ar";
  $(".lang-globe").innerHTML=ICONS.all;
  const menu=$("#langMenu");
  menu.innerHTML=LANGS.map(l=>`<button class="lang-item" data-lang="${l.code}" type="button" role="menuitemradio" aria-checked="false" lang="${l.code}"><span>${esc(l.label)}</span><span class="lang-check" aria-hidden="true">✓</span></button>`).join("");
  const btn=$("#langBtn");
  const hideMenu=()=>{ menu.classList.add("hidden"); btn.setAttribute("aria-expanded","false"); };
  const closeMenu=()=>{ if(!menu.classList.contains("hidden") && !requestCloseLayer("lang")) hideMenu(); };
  btn.onclick=e=>{
    e.stopPropagation();
    if(menu.classList.contains("hidden")){
      menu.classList.remove("hidden"); btn.setAttribute("aria-expanded","true");
      pushLayer("lang", hideMenu);
    } else closeMenu();
  };
  $$(".lang-item",menu).forEach(b=>b.onclick=()=>{ setLang(b.dataset.lang); closeMenu(); });
  document.addEventListener("click",e=>{ if(!e.target.closest(".lang-wrap")) closeMenu(); });
  applyStaticLang();
}

/* ---------- التهيئة ---------- */
function renderAll(){ renderRegions(); renderCats(); renderGrid(); }
function setTab(tab, fromBack){
  if(!fromBack && tab!==state.tab){
    const prev=state.tab;
    pushLayer("tab", ()=>setTab(prev, true));
  }
  state.tab=tab;
  $("#tabLandmarks").classList.toggle("active",tab==="landmarks");
  $("#tabHotels").classList.toggle("active",tab==="hotels");
  $("#tabPlan").classList.toggle("active",tab==="plan");
  $("#browseSection").classList.toggle("hidden",tab==="plan");
  $("#planSection").classList.toggle("hidden",tab!=="plan");
  if(tab!=="plan") renderAll();
}
async function init(){
  initLang();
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
    if(!("Notification" in window)){ toast(t("notifyUnsupported")); return; }
    const perm=await Notification.requestPermission();
    if(perm==="granted"){
      store.set("notifyOptIn",true);
      new Notification(t("appName"),{body:t("notifyBody"),icon:"icons/icon-192.png"});
      toast(t("notifyOn"));
    } else toast(t("notifyDenied"));
  };
  try{
    const [places, regions] = await Promise.all([
      fetch("data/places.json").then(r=>r.json()),
      fetch("data/regions.json").then(r=>r.json())
    ]);
    const override=store.get("adminOverride",null);
    state.data = override && override.landmarks ? override : places;
    state.regions = regions.regions||[];
    state.dataVersion={version:places.version||"1",updatedAt:places.updatedAt||"",note:regions.sourceNote||"",noteEn:regions.sourceNoteEn||""};
    renderDataVersion();
  }catch(e){
    $("#grid").innerHTML=`<div class="empty"><h3>${esc(t("loadError"))}</h3><p>${esc(t("loadErrorText"))}</p></div>`;
    return;
  }
  const stats=store.get("stats",{visits:0,views:{}}); stats.visits=(stats.visits||0)+1; store.set("stats",stats);
  renderCounts(); renderAll(); updateHero();
  renderPlanRegionOptions();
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
  const setView=v=>{ state.view=v; $("#viewGrid").classList.toggle("active",v==="grid"); $("#viewMap").classList.toggle("active",v==="map"); renderGrid(); };
  $("#viewGrid").onclick=()=>{ if(state.view==="map" && requestCloseLayer("map")) return; setView("grid"); };
  $("#viewMap").onclick=()=>{ if(state.view!=="map"){ pushLayer("map", ()=>setView("grid")); setView("map"); } };
  $("#mapZoomIn").onclick=()=>{ state.mapZoom=Math.min(4,state.mapZoom*1.4); renderGrid(); };
  $("#mapZoomOut").onclick=()=>{ state.mapZoom=Math.max(1,state.mapZoom/1.4); renderGrid(); };
  $("#resetFilters").onclick=()=>{
    state.region=""; state.cat=""; state.query=""; state.favOnly=false;
    $("#searchInput").value=""; $("#favFilterBtn").setAttribute("aria-pressed","false");
    renderAll(); updateHero();
  };
  $("#detail").addEventListener("click",e=>{ if(e.target.id==="detail") closeDetail(); });

  $("#planBuild").onclick=buildPlan;
  $("#planSave").onclick=()=>{
    if(!currentPlan) return;
    const plans=store.get("plans",[]); plans.unshift(currentPlan);
    store.set("plans",plans.slice(0,10)); renderSavedPlans(); toast(t("planSaved"));
  };
  $("#planShare").onclick=()=>{
    if(!currentPlan) return;
    const arrow=langInfo().dir==="rtl"?" ← ":" → ";
    const text=t("planShareTitle",{region:regionName(currentPlan.region),days:currentPlan.days})+"\n"+
      currentPlan.planDays.map(d=>t("planDayShare",{d:d.day,stops:d.stops.map(s=>isAr()?s.name:(s.nameEn||s.name)).join(arrow)})+
        (d.hotel?" | "+t("planStayShare",{name:isAr()?d.hotel.name:(d.hotel.nameEn||d.hotel.name)}):"")).join("\n");
    shareText(text,location.href.split("#")[0]);
  };
  const appUrl=location.href.split("#")[0];
  const qr=$("#qrImg");
  qr.src="https://api.qrserver.com/v1/create-qr-code/?size=264x264&margin=8&data="+encodeURIComponent(appUrl);
  qr.onerror=()=>qr.classList.add("hidden");
  $("#shareBtn").onclick=()=>shareText(t("shareAppText"),appUrl);
  $("#copyLinkBtn").onclick=async()=>{
    try{ await navigator.clipboard.writeText(appUrl); toast(t("linkCopied")); }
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
  if(m){ /* رابط عميق: الرئيسية أسفل الطبقة حتى يرجع لها زر الهاتف لا يخرج */
    try{ history.replaceState(null,"",location.pathname+location.search); }catch(e){}
    openDetail(decodeURIComponent(m[1]));
  }
}
function locate(fromSort){
  if(!navigator.geolocation){ toast(t("geoUnsupported")); return; }
  toast(t("geoLocating"));
  navigator.geolocation.getCurrentPosition(pos=>{
    state.userLoc={lat:pos.coords.latitude,lng:pos.coords.longitude};
    store.set("userLoc",state.userLoc);
    const note=$("#locNote");
    note.classList.remove("hidden");
    note.textContent=t("geoDone");
    if(fromSort) state.sort="nearest";
    renderGrid();
  },()=>toast(t("geoFailed")),{timeout:10000});
}
document.addEventListener("DOMContentLoaded",init);
