"use strict";
/* إدارة رحّال السعودية — تعديلات محلية + تصدير JSON للنشر */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store={
  get(k,d){try{const v=localStorage.getItem("saudiTourism."+k);return v?JSON.parse(v):d;}catch{return d;}},
  set(k,v){try{localStorage.setItem("saudiTourism."+k,JSON.stringify(v));}catch{}},
  del(k){try{localStorage.removeItem("saudiTourism."+k);}catch{}}
};
const REGIONS=["الرياض","مكة المكرمة","المدينة المنورة","القصيم","الشرقية","عسير","تبوك","حائل","الحدود الشمالية","جازان","نجران","الباحة","الجوف"];
let data={landmarks:[],hotels:[]};
function toast(m){const t=$("#toast");t.textContent=m;t.classList.remove("hidden");clearTimeout(t._h);t._h=setTimeout(()=>t.classList.add("hidden"),3200);}
function save(){
  data.updatedAt=new Date().toISOString().slice(0,10);
  store.set("adminOverride",data);
  renderAll();
}
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||("place-"+Date.now());
function field(name,label,val="",type="text",full=false,attrs=""){
  return `<label class="${full?"full":""}">${label}<input name="${name}" type="${type}" value="${esc(val)}" ${attrs}></label>`;
}
function area(name,label,val=""){
  return `<label class="full">${label}<textarea name="${name}" rows="3">${esc(val)}</textarea></label>`;
}
function regionSelect(val){
  return `<label>المنطقة<select name="region">${REGIONS.map(r=>`<option ${r===val?"selected":""}>${r}</option>`).join("")}</select></label>`;
}
function landmarkFormHTML(p={}){
  const img=(p.images||[])[0]||{};
  return `
  <input type="hidden" name="id" value="${esc(p.id||"")}">
  ${field("name","اسم المعلم *",p.name,"text",false,"required")}
  ${regionSelect(p.region)}
  ${field("city","المدينة/المحافظة",p.city)}
  ${field("category","التصنيف (أثري/طبيعي/ساحلي/جبلي/ديني…)",p.category)}
  ${field("lat","خط العرض",p.lat,"number",false,'step="any"')}
  ${field("lng","خط الطول",p.lng,"number",false,'step="any"')}
  ${area("summary","ملخص سطر واحد",p.summary)}
  ${area("description","الوصف",p.description)}
  ${area("history","النبذة التاريخية",p.history)}
  ${area("importance","الأهمية",p.importance)}
  ${area("facts","حقائق سريعة (كل حقيقة في سطر)",(p.facts||[]).join("\n"))}
  ${field("imgUrl","رابط صورة مرخصة (Wikimedia Commons)",img.url,"url",true)}
  ${field("imgAuthor","المصور",img.author)}
  ${field("imgLicense","الترخيص",img.license)}
  ${field("imgSource","صفحة مصدر الصورة",img.sourcePage,"url",true)}
  <div class="full" style="display:flex;gap:8px;flex-wrap:wrap">
    <button class="btn gold" type="submit">${p.id?"حفظ التعديل":"إضافة المعلم"}</button>
    <button class="btn ghost" type="button" data-clear="landmark">نموذج جديد</button>
    <label class="btn ghost" style="cursor:pointer">صورة من جهازك (للمعاينة المحلية)<input type="file" accept="image/*" data-device-img="landmark" hidden></label>
  </div>`;
}
function hotelFormHTML(p={}){
  const img=(p.images||[])[0]||{};
  const rooms=(p.rooms||[]).map(r=>[r.name,r.price||"",r.capacity||"",r.status||"available"].join(" | ")).join("\n");
  return `
  <input type="hidden" name="id" value="${esc(p.id||"")}">
  ${field("name","اسم الفندق *",p.name,"text",false,"required")}
  ${regionSelect(p.region)}
  ${field("city","المدينة",p.city)}
  ${field("stars","النجوم (فقط إن موثقة)",p.stars??"","number",false,'min="1" max="5"')}
  ${field("lat","خط العرض",p.lat,"number",false,'step="any"')}
  ${field("lng","خط الطول",p.lng,"number",false,'step="any"')}
  ${area("summary","وصف مختصر موثق",p.summary)}
  ${field("amenities","المرافق (مفصولة بفاصلة)",(p.amenities||[]).join("، "),"text",true)}
  ${field("pricePerNight","سعر الليلة (فقط إن موثق)",p.pricePerNight??"","number")}
  ${field("priceDate","تاريخ توثيق السعر",p.priceDate,"date")}
  ${field("officialUrl","رابط الموقع الرسمي/الحجز",p.officialUrl,"url",true)}
  ${area("rooms","الغرف: كل سطر «الاسم | السعر | السعة | available/booked»",rooms)}
  ${field("imgUrl","رابط صورة مرخصة (Wikimedia Commons)",img.url,"url",true)}
  ${field("imgAuthor","المصور",img.author)}
  ${field("imgLicense","الترخيص",img.license)}
  <div class="full" style="display:flex;gap:8px;flex-wrap:wrap">
    <button class="btn gold" type="submit">${p.id?"حفظ التعديل":"إضافة الفندق"}</button>
    <button class="btn ghost" type="button" data-clear="hotel">نموذج جديد</button>
    <label class="btn ghost" style="cursor:pointer">صورة من جهازك (للمعاينة المحلية)<input type="file" accept="image/*" data-device-img="hotel" hidden></label>
  </div>`;
}
function imagesFrom(fd,existing){
  const url=fd.get("imgUrl").trim();
  const rest=(existing?.images||[]).slice(1);
  if(!url) return rest;
  return [{url,author:fd.get("imgAuthor").trim(),license:fd.get("imgLicense").trim(),
    sourcePage:(fd.get("imgSource")||"").trim()||url},...rest];
}
function bindForms(){
  $("#landmarkForm").onsubmit=e=>{
    e.preventDefault();
    const fd=new FormData(e.target);
    const id=fd.get("id")||slug(fd.get("name"));
    const existing=data.landmarks.find(p=>p.id===id);
    const p={...(existing||{}),id,name:fd.get("name").trim(),region:fd.get("region"),
      city:fd.get("city").trim(),category:fd.get("category").trim(),
      lat:parseFloat(fd.get("lat"))||null,lng:parseFloat(fd.get("lng"))||null,
      summary:fd.get("summary").trim(),description:fd.get("description").trim(),
      history:fd.get("history").trim(),importance:fd.get("importance").trim(),
      facts:fd.get("facts").split("\n").map(s=>s.trim()).filter(Boolean),
      images:imagesFrom(fd,existing),sources:existing?.sources||[]};
    data.landmarks=existing?data.landmarks.map(x=>x.id===id?p:x):[p,...data.landmarks];
    save(); e.target.innerHTML=landmarkFormHTML(); bindFormExtras();
    toast("حُفظ المعلم على هذا الجهاز");
  };
  $("#hotelForm").onsubmit=e=>{
    e.preventDefault();
    const fd=new FormData(e.target);
    const id=fd.get("id")||slug(fd.get("name"));
    const existing=data.hotels.find(p=>p.id===id);
    const rooms=fd.get("rooms").split("\n").map(s=>s.trim()).filter(Boolean).map(line=>{
      const [name,price,capacity,status]=line.split("|").map(x=>(x||"").trim());
      return {name,price:parseFloat(price)||null,capacity,status:status==="booked"?"booked":"available"};
    });
    const p={...(existing||{}),id,name:fd.get("name").trim(),region:fd.get("region"),
      city:fd.get("city").trim(),stars:parseInt(fd.get("stars"))||null,
      lat:parseFloat(fd.get("lat"))||null,lng:parseFloat(fd.get("lng"))||null,
      summary:fd.get("summary").trim(),
      amenities:fd.get("amenities").split(/[،,]/).map(s=>s.trim()).filter(Boolean),
      pricePerNight:parseFloat(fd.get("pricePerNight"))||null,
      currency:"ر.س",priceDate:fd.get("priceDate")||null,
      officialUrl:fd.get("officialUrl").trim(),rooms,
      images:imagesFrom(fd,existing),sources:existing?.sources||[]};
    data.hotels=existing?data.hotels.map(x=>x.id===id?p:x):[p,...data.hotels];
    save(); e.target.innerHTML=hotelFormHTML(); bindFormExtras();
    toast("حُفظ الفندق على هذا الجهاز");
  };
  bindFormExtras();
}
function bindFormExtras(){
  document.querySelectorAll("[data-clear]").forEach(b=>b.onclick=()=>{
    if(b.dataset.clear==="landmark") $("#landmarkForm").innerHTML=landmarkFormHTML();
    else $("#hotelForm").innerHTML=hotelFormHTML();
    bindFormExtras();
  });
  document.querySelectorAll("[data-device-img]").forEach(inp=>inp.onchange=()=>{
    const f=inp.files[0]; if(!f) return;
    const form=inp.dataset.deviceImg==="landmark"?$("#landmarkForm"):$("#hotelForm");
    const apply=dataUrl=>{
      form.querySelector('[name="imgUrl"]').value=dataUrl;
      const lic=form.querySelector('[name="imgLicense"]'); if(lic) lic.value="صورة المالك/بإذن — محلية حتى النشر";
      let prev=form.querySelector(".device-preview");
      if(!prev){prev=document.createElement("img");prev.className="device-preview full";form.appendChild(prev);}
      prev.src=dataUrl;
      toast("أُرفقت الصورة وحُفظت محلياً؛ للنشر العام صدّر JSON وارفعه للمستودع");
    };
    const url=URL.createObjectURL(f); const img=new Image();
    img.onload=()=>{
      try{
        const max=1280, scale=Math.min(1,max/Math.max(img.width,img.height));
        const c=document.createElement("canvas");
        c.width=Math.round(img.width*scale); c.height=Math.round(img.height*scale);
        c.getContext("2d").drawImage(img,0,0,c.width,c.height);
        apply(c.toDataURL("image/jpeg",0.82));
      }catch{ const r=new FileReader(); r.onload=()=>apply(r.result); r.readAsDataURL(f); }
      URL.revokeObjectURL(url);
    };
    img.onerror=()=>{ const r=new FileReader(); r.onload=()=>apply(r.result); r.readAsDataURL(f); };
    img.src=url;
  });
}
function listHTML(list,kind){
  if(!list.length) return `<p style="color:var(--muted)">لا نتائج.</p>`;
  return list.map(p=>`<div class="list-row"><span><b>${esc(p.name)}</b><br><small>${esc(p.city||"")} · ${esc(p.region||"")} · ${(p.images||[]).length} صورة</small></span>
    <span style="display:flex;gap:6px;flex:none">
      <button class="btn ghost small" data-edit="${kind}:${esc(p.id)}" type="button">تعديل</button>
      <button class="btn ghost small" data-del="${kind}:${esc(p.id)}" type="button">حذف</button>
    </span></div>`).join("");
}
function renderAll(){
  const stats=store.get("stats",{visits:0,views:{}});
  const top=Object.entries(stats.views||{}).sort((a,b)=>b[1]-a[1])[0];
  const topName=top?([...data.landmarks,...data.hotels].find(p=>p.id===top[0])?.name||top[0]):"—";
  $("#statTiles").innerHTML=`
    <div class="tile"><b>${data.landmarks.length}</b>معلم</div>
    <div class="tile"><b>${data.hotels.length}</b>فندق</div>
    <div class="tile"><b>${data.landmarks.filter(p=>(p.images||[]).length).length}</b>معلم بصورة موثقة</div>
    <div class="tile"><b>${stats.visits||0}</b>زيارة على هذا الجهاز</div>
    <div class="tile"><b style="font-size:1rem">${esc(topName)}</b>الأكثر مشاهدة هنا</div>
    <div class="tile"><b>${store.get("favs",[]).length}</b>في مفضلة هذا الجهاز</div>`;
  const ql=($("#adminSearchL").value||"").trim(), qh=($("#adminSearchH").value||"").trim();
  $("#landmarkList").innerHTML=listHTML(data.landmarks.filter(p=>!ql||(p.name+p.city+p.region).includes(ql)),"landmark");
  $("#hotelList").innerHTML=listHTML(data.hotels.filter(p=>!qh||(p.name+p.city+p.region).includes(qh)),"hotel");
  document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{
    const [kind,id]=b.dataset.edit.split(/:(.+)/);
    if(kind==="landmark"){
      const p=data.landmarks.find(x=>x.id===id);
      $("#landmarkForm").innerHTML=landmarkFormHTML(p);
      $("#landmarkForm").closest("details").open=true;
      $("#landmarkForm").scrollIntoView({behavior:"smooth"});
    }else{
      const p=data.hotels.find(x=>x.id===id);
      $("#hotelForm").innerHTML=hotelFormHTML(p);
      $("#hotelForm").closest("details").open=true;
      $("#hotelForm").scrollIntoView({behavior:"smooth"});
    }
    bindFormExtras();
  });
  document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{
    const [kind,id]=b.dataset.del.split(/:(.+)/);
    const list=kind==="landmark"?data.landmarks:data.hotels;
    const p=list.find(x=>x.id===id);
    if(!confirm(`حذف «${p?.name}» من بيانات هذا الجهاز؟`)) return;
    if(kind==="landmark") data.landmarks=data.landmarks.filter(x=>x.id!==id);
    else data.hotels=data.hotels.filter(x=>x.id!==id);
    save(); toast("حُذف على هذا الجهاز");
  });
}
async function init(){
  try{
    const published=await fetch("data/places.json").then(r=>r.json());
    const override=store.get("adminOverride",null);
    data=override&&override.landmarks?override:published;
  }catch{ data={landmarks:[],hotels:[]}; }
  $("#landmarkForm").innerHTML=landmarkFormHTML();
  $("#hotelForm").innerHTML=hotelFormHTML();
  bindForms(); renderAll();
  $("#adminSearchL").addEventListener("input",renderAll);
  $("#adminSearchH").addEventListener("input",renderAll);
  $("#exportBtn").onclick=()=>{
    const text=JSON.stringify(data,null,2);
    if(window.AdminBridge&&window.AdminBridge.saveJson){
      window.AdminBridge.saveJson("places.json",text);
      $("#adminMsg").textContent="حُفظ places.json في التنزيلات — ضعه في data/ بالمستودع وانشره ليصل كل الزوار.";
      return;
    }
    const blob=new Blob([text],{type:"application/json"});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob); a.download="places.json"; a.click();
    URL.revokeObjectURL(a.href);
    $("#adminMsg").textContent="صُدّر places.json — ضعه في data/ بالمستودع وانشره ليصل كل الزوار.";
  };
  $("#importFile").onchange=async e=>{
    const f=e.target.files[0]; if(!f) return;
    try{
      const parsed=JSON.parse(await f.text());
      if(!Array.isArray(parsed.landmarks)||!Array.isArray(parsed.hotels)) throw 0;
      data=parsed; save(); toast("استُوردت البيانات على هذا الجهاز");
    }catch{ toast("ملف غير صالح: يلزم landmarks وhotels"); }
  };
  $("#resetBtn").onclick=async()=>{
    if(!confirm("إلغاء تعديلات هذا الجهاز والعودة لبيانات النشر؟")) return;
    store.del("adminOverride");
    data=await fetch("data/places.json").then(r=>r.json());
    renderAll(); toast("عادت بيانات النشر");
  };
  let deferred=null;
  const installBtn=$("#installAdmin");
  if(installBtn){
    addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;installBtn.classList.remove("hidden");});
    installBtn.onclick=async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;installBtn.classList.add("hidden");};
  }
  if("serviceWorker" in navigator && location.protocol.startsWith("http")){
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
}
/* زر رجوع الهاتف: يغلق القسم المفتوح أخيراً خطوة خطوة، والخروج فقط
   عندما لا قسم مفتوحاً فوق الحالة الابتدائية. */
const openStack=[];
function trackSections(){
  document.querySelectorAll("details").forEach(d=>{
    if(d._tracked) return; d._tracked=true;
    d.addEventListener("toggle",()=>{
      const i=openStack.indexOf(d);
      if(d.open&&i<0) openStack.push(d);
      if(!d.open&&i>=0) openStack.splice(i,1);
    });
  });
}
window.__adminBack=function(){
  while(openStack.length){
    const d=openStack[openStack.length-1];
    if(d.open){ d.open=false; d.scrollIntoView({behavior:"smooth",block:"start"}); return true; }
    openStack.pop();
  }
  return false;
};
window.AdminLayers={depth:()=>openStack.filter(d=>d.open).length};
document.addEventListener("DOMContentLoaded",()=>{
  if(window.AdminBridge){
    const i=$("#installAdmin"); if(i) i.remove();
    const o=$("#openVisitor"); if(o) o.remove();
  }
  trackSections();
  init();
});
