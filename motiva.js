'use strict';
/* MOTIVA (26.12): moduł codziennej refleksji w osobistym profilu rodzica.
   Treść w data/motiva.json (1000 kart, 20 kategorii, 6 ćwiczeń, 6 programów; przeniesione z MOTIVA 1.0 bez zmian).
   Dane tylko na tym telefonie, osobno dla każdego profilu (VU_MOT_KEY + id). Bez monet, punktów, synchronizacji i analityki.
   Oddech i wyciszenie są już w „Mój sen” (calm), więc moduł do nich odsyła zamiast je powielać. */
const VU_MOT_KEY='vitaup.motiva.v1.';
const VU_MOT_THEMES=[['vitaup','VitaUp'],['nature','Nature'],['premium','Premium'],['zen','Zen'],['universe','Universe']];
const VU_MOT_GROUPS=[['Na trudniejszy dzień',[1,10,20,18]],['Na rozruch',[5,8,9,13]],['O sobie',[2,3,11,4,15]],['Życie na co dzień',[6,7,12,16,17]],['Na zmianę',[14,19]]].map(([n,l])=>[n,l.map(i=>'cat-'+String(i).padStart(2,'0'))]);
const VU_MOT_LINKS={'cat-01':['calm','Wycisz się','Ćwiczenie oddechu i inne sposoby na spokój'],'cat-10':['calm','Wycisz się','Ćwiczenie oddechu i inne sposoby na spokój'],
  'cat-20':['sleep','Mój sen','Zapisz sen albo zobacz ciekawostki'],'cat-07':['calm','Notatka na jutro','Zapisz jedną rzecz na rano i odłóż dzień'],
  'cat-05':['train','Trening','Zamień energię w ruch'],'cat-08':['train','Trening','Zobacz najbliższą sesję'],'cat-09':['train','Trening','Zobacz najbliższą sesję']};
let vuMotDb=null,vuMotLoading=null,vuMotFail=false;
const vuMotUi={};

function vuMotOk(){return vuOwnPl();}
function vuMotReset(){
  for(const k of Object.keys(vuMotUi))delete vuMotUi[k];
  Object.assign(vuMotUi,{tab:'today',mode:'mode-1',cat:null,card:null,prog:null,soft:false,mean:false,refl:false,focus:false,saved:'',ex:0,flip:false,exSaved:false,q:'',drafts:{},msg:'',own:''});
}
vuMotReset();

/* ---------- treść ---------- */
// Angielska wersja (motiva.en.json) podmienia same teksty: identyfikatory, oceny i postępy są wspólne dla obu języków.
function vuMotEn(d,e){
  return {...d,en:true,softPrefix:e.softPrefix,strings:e.strings,categories:d.categories.map((x,i)=>({...x,name:e.categories[i]})),modes:d.modes.map((x,i)=>({...x,name:e.modes[i][0],hint:e.modes[i][1]})),programs:d.programs.map((x,i)=>({...x,name:e.programs[i],pl:x.name})),
    exercises:d.exercises.map((x,i)=>({...x,name:e.exercises[i][0],text:e.exercises[i][1],prompt:e.exercises[i][2],alternative:e.exercises[i][3]})),cards:d.cards.map((c,i)=>[c[0],e.cards[i][0],e.cards[i][1],c[3],c[4],c[5],c[1]])};
}
function vuMotLang(){if(vuMotDb&&!!vuMotDb.en!==vuEn())vuMotDb=null;}
function vuMotBuild(d){
  const cards=d.cards.map(([id,text,soft,m,a,level,pl=text])=>({id,categoryId:'cat-'+id.slice(7,9),position:Number(id.slice(10,12)),variant:/^(Świadomie wybieram, by|Nie muszę robić wszystkiego naraz;|Daję sobie przestrzeń, aby)/.test(pl),text,pl,soft:soft===0?d.softPrefix+text:soft,meaning:d.strings[m],action:d.strings[a],level}));
  return {...d,cards,byId:new Map(cards.map(c=>[c.id,c])),byText:new Map(cards.flatMap(c=>[[c.pl,c],[c.text,c]])),byCat:new Map(d.categories.map(c=>[c.id,cards.filter(x=>x.categoryId===c.id)]))};
}
function vuMotLoad(){
  if(vuMotDb||vuMotLoading)return;
  vuMotFail=false;
  const en=vuEn(),get=f=>fetch(f).then(r=>{if(!r.ok)throw new Error('motiva '+r.status);return r.json();});
  vuMotLoading=Promise.all([get('data/motiva.json'),en?get('data/motiva.en.json'):null]).then(([d,e])=>{vuMotDb=vuMotBuild(e?vuMotEn(d,e):d);})
    .catch(()=>{vuMotFail=true;}).finally(()=>{vuMotLoading=null;if(vu.page==='motiva'||vu.page==='home'||vu.page==='grow')render();});
}
const vuMotCat=id=>vuMotDb.categories.find(c=>c.id===id);

/* ---------- zapis ---------- */
function vuMotRaw(id=state.meId){return VU_MOT_KEY+id;}
function vuMotData(){
  let o={};try{o=JSON.parse(localStorage.getItem(vuMotRaw())||'{}')||{};}catch(e){o={};}
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
  return {...obj(o),v:1,favs:Array.isArray(o.favs)?o.favs:[],hist:Array.isArray(o.hist)?o.hist:[],ratings:obj(o.ratings),plans:obj(o.plans),theme:VU_MOT_THEMES.some(([k])=>k===o.theme)?o.theme:'vitaup'};
}
function vuMotSave(d){try{localStorage.setItem(vuMotRaw(),JSON.stringify(d));return true;}catch(e){return false;}}
const VU_MOT_FULL='Brak miejsca na telefonie. Nic nie zapisano, a Twój tekst został w polu.';
// Karty zapisujemy po id, własne myśli i nieznane teksty dosłownie.
const vuMotRef=text=>vuMotDb.byText.get(text)?.id||text;
const vuMotText=ref=>vuMotDb.byId.get(ref)?.text||ref;

/* ---------- wybór karty ---------- */
function vuMotCurrent(){
  if(!vuMotUi.cat){const m=vuMotDb.modes[0];vuMotUi.mode=m.id;vuMotUi.cat=m.categoryId;}
  if(!vuMotDb.byId.has(vuMotUi.card))vuMotUi.card=vuMotDb.byCat.get(vuMotUi.cat)[0].id;
  return vuMotDb.byId.get(vuMotUi.card);
}
function vuMotOpen(id,prog=null){
  const c=vuMotDb.byId.get(id);if(!c)return;
  Object.assign(vuMotUi,{tab:'today',cat:c.categoryId,card:id,prog,soft:false,mean:false,refl:false,saved:'',msg:''});
}
function vuMotMove(dir){
  const c=vuMotCurrent(),list=vuMotDb.byCat.get(c.categoryId),r=vuMotData().ratings,n=list.length;
  for(let i=1;i<=n;i++){const x=list[(c.position-1+dir*i+n*n)%n];if(r[x.id]!==-1){vuMotOpen(x.id);return true;}}
  vuMotOpen(c.id);return false;
}
const vuMotAllSkipped=cat=>{const r=vuMotData().ratings;return vuMotDb.byCat.get(cat).every(c=>r[c.id]===-1);};
function vuMotDraft(){
  if(typeof document==='undefined')return;
  document.querySelectorAll('[data-mot-draft]').forEach(el=>{vuMotUi.drafts[el.dataset.motDraft]=String(el.value||'').slice(0,2000);});
}
const vuMotField=(key,label,ph)=>`<label class="vu-mot-field">${esc(label)}<textarea data-mot-draft="${esc(key)}" maxlength="2000" rows="3" placeholder="${esc(ph)}">${esc(vuMotUi.drafts[key]||'')}</textarea></label>`;

/* ---------- widoki ---------- */
function vuMotEntry(){
  if(!vuMotOk()||journalKey()!==dayKey())return '';
  if(!vuMotDb&&!vuMotFail)vuMotLoad();
  const d=vuMotDb&&vuMotData(),p=d&&vuMotDb.programs.find(x=>d.plans[x.id]>0&&d.plans[x.id]<x.steps),c=vuMotDb&&vuMotCurrent();
  return `<button type="button" class="vu-mot-entry" data-vu="page" data-page="motiva"><span class="vu-mot-disc" aria-hidden="true"></span><small>MOTIVA</small><strong>${c?esc(c.text):'Myśl na dziś i jeden mały krok'}</strong><span>${p?`${esc(p.name)}: ${d.plans[p.id]} z ${p.steps}`:'Myśl na dziś'}${vuIcon('chevron')}</span></button>`;
}
function vuMotToday(){
  const D=vuMotDb,c=vuMotCurrent(),d=vuMotData(),u=vuMotUi,mode=D.modes.find(m=>m.id===u.mode),fav=d.favs.includes(c.id),rate=d.ratings[c.id];
  const prog=u.prog&&D.programs.find(p=>p.id===u.prog),link=VU_MOT_LINKS[c.categoryId],skipped=vuMotAllSkipped(c.categoryId);
  const pick=u.focus?'':`<div class="vu-mot-modes" role="group" aria-label="Pora">${D.modes.map(m=>`<button type="button" data-vu="mot-mode" data-id="${m.id}" aria-pressed="${m.id===u.mode}">${esc(m.name)}</button>`).join('')}</div>`;
  const card=skipped&&!prog?`<article class="vu-mot-card" data-sky="${u.mode}"><blockquote>Wszystkie myśli z tej kategorii są pominięte.</blockquote><button type="button" class="vu-mot-main" data-vu="mot-unskip">Pokaż je ponownie</button></article>`:
    `<article class="vu-mot-card" data-sky="${u.mode}" data-mot-swipe="1"><span class="vu-mot-disc" aria-hidden="true"></span><div class="vu-mot-top">${prog?`<span>${esc(prog.name)}, krok ${(d.plans[prog.id]||0)+1} z ${prog.steps}</span>`:`<button type="button" class="vu-mot-catbtn" data-vu="mot-tab" data-k="library" aria-label="Kategoria: ${esc(vuMotCat(c.categoryId).name)}. Zmień">${esc(vuMotCat(c.categoryId).name)}${vuIcon('chevron')}</button>`}<button type="button" data-vu="mot-fav" aria-pressed="${fav}" class="vu-mot-fav" aria-label="${fav?'Usuń z ulubionych':'Dodaj do ulubionych'}"><svg viewBox="0 0 24 24" fill="${fav?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.500-9-9c-1.500-4 1-7 4.500-7C10 4 12 6.500 12 6.500S14 4 16.500 4C20 4 22.500 7 21 11c-2 4.500-9 9-9 9z"/></svg></button></div>
    <blockquote aria-live="polite">${esc(c.text)}</blockquote><p>${esc(mode.hint)}</p>
    <div class="vu-mot-step"><button type="button" data-vu="mot-prev" aria-label="Poprzednia myśl">${vuIcon('chevron','vu-back-ic')}</button><span>${c.position} z ${D.byCat.get(c.categoryId).length}</span><button type="button" data-vu="mot-next" aria-label="Następna myśl">${vuIcon('chevron')}</button></div></article>`;
  const rest=skipped&&!prog?'':`<div class="vu-mot-row"><button type="button" data-vu="mot-like" aria-pressed="${rate===1}">Trafia do mnie</button><button type="button" data-vu="mot-soft" aria-expanded="${u.soft}">Łagodniej</button><button type="button" data-vu="mot-skip">Pomiń</button></div>
    ${u.soft?`<p class="vu-mot-box">${esc(c.soft)}</p>`:''}
    ${u.saved?`<div class="vu-mot-box vu-mot-done"><p>${esc(u.saved)}</p>${link?`<button type="button" class="vu-mot-link" data-vu="page" data-page="${link[0]}"><span><strong>${esc(link[1])}</strong><small>${esc(link[2])}</small></span>${vuIcon('chevron','vu-arrow')}</button>`:''}</div>`:
      u.refl?`<section class="vu-mot-box">${vuMotField(c.id,'Co możesz dziś zrobić, żeby wprowadzić tę myśl w życie?','Notatka jest opcjonalna')}<button type="button" class="vu-mot-main" data-vu="mot-finish">Zakończ praktykę</button></section>`:
      `<button type="button" class="vu-mot-main" data-vu="mot-refl">Chwila refleksji</button>`}
    <section class="vu-mot-box"><h3>Mały krok</h3><p>${esc(c.action)}</p><button type="button" class="vu-mot-text" data-vu="mot-mean" aria-expanded="${u.mean}">Zrozum znaczenie</button>${u.mean?`<p>${esc(c.meaning)}</p>`:''}</section>`;
  return pick+card+rest+`<button type="button" class="vu-mot-text" data-vu="mot-focus">${u.focus?'Wyjdź ze skupienia':'Tryb skupienia'}</button>`;
}
function vuMotFind(q){
  const s=String(q||'').trim().toLocaleLowerCase('pl');if(!s)return null;
  return vuMotDb.cards.filter(c=>(vuMotCat(c.categoryId).name+' '+c.text).toLocaleLowerCase('pl').includes(s));
}
function vuMotResults(){
  const r=vuMotFind(vuMotUi.q);
  const now=vuMotCurrent().categoryId;
  if(!r)return VU_MOT_GROUPS.map(([n,ids])=>`<section class="vu-mot-group"><h2 class="vu-mot-ask">${n}</h2><div class="vu-mot-cats">${ids.map(id=>`<button type="button" data-vu="mot-cat" data-id="${id}" aria-pressed="${id===now}">${esc(vuMotCat(id).name)}</button>`).join('')}</div></section>`).join('');
  return `<p class="vu-mot-count" role="status">${r.length?`Wyniki: ${r.length}${r.length>80?' (pokazuję pierwsze 80)':''}`:'Brak wyników. Spróbuj krótszego słowa.'}</p><div class="vu-mot-list">${r.slice(0,80).map(c=>`<button type="button" data-vu="mot-open" data-id="${c.id}"><small>${esc(vuMotCat(c.categoryId).name)}</small><span>${esc(c.text)}</span></button>`).join('')}</div>`;
}
function vuMotLibrary(){
  return `<label class="vu-mot-field">Szukaj w 1000 myśli<input type="search" id="vu-mot-q" value="${esc(vuMotUi.q)}" autocomplete="off" enterkeyhint="search"></label><div id="vu-mot-results">${vuMotResults()}</div>`;
}
function vuMotStudio(){
  const D=vuMotDb,u=vuMotUi,e=D.exercises[u.ex]||D.exercises[0],d=vuMotData();
  return `<div class="vu-mot-cats" role="group" aria-label="Ćwiczenie">${D.exercises.map((x,i)=>`<button type="button" data-vu="mot-ex" data-i="${i}" aria-pressed="${i===u.ex}">${esc(x.name)}</button>`).join('')}</div>
    <article class="vu-mot-card vu-mot-ex" data-sky="mode-2"><div class="vu-mot-top"><span>${esc(e.name)}</span></div><blockquote aria-live="polite">${esc(u.flip&&e.alternative?e.alternative:e.text)}</blockquote><p>${esc(e.prompt)}</p>${e.alternative?`<button type="button" class="vu-mot-text" data-vu="mot-flip">${u.flip?'Wróć do myśli':'Zmień perspektywę'}</button>`:''}</article>
    ${u.exSaved?`<div class="vu-mot-box vu-mot-done"><p>Refleksja zapisana. Znajdziesz ją w zakładce Moje.</p></div>`:`<section class="vu-mot-box">${vuMotField(e.id,'Twoja odpowiedź','Notatka jest opcjonalna')}<button type="button" class="vu-mot-main" data-vu="mot-ex-save">Zapisz refleksję</button></section>`}
    <h2 class="vu-mot-ask">Programy</h2><p class="vu-mot-sub">Kolejne praktyki w Twoim tempie. Przerwa niczego nie zeruje.</p>
    <div class="vu-mot-progs">${D.programs.map(p=>{const n=Math.min(p.steps,d.plans[p.id]||0);return `<button type="button" data-vu="mot-prog" data-id="${p.id}"${n>=p.steps?' disabled':''}><span><strong>${esc(p.name)}</strong><small>${n>=p.steps?'Ukończony':`${n} z ${p.steps} praktyk`}</small></span><i aria-hidden="true"><b style="width:${Math.round(100*n/p.steps)}%"></b></i></button>`;}).join('')}</div>`;
}
function vuMotDate(h){return h.at?new Date(h.at).toLocaleDateString(appLocale(),{day:'numeric',month:'long',year:'numeric'}):String(h.date||'');}
function vuMotMine(){
  const d=vuMotData(),rem=vuRem().motiva;
  return `<h2 class="vu-mot-ask">Ulubione i własne myśli</h2><div class="vu-mot-list">${d.favs.map((r,i)=>`<div class="vu-mot-item">${vuMotDb.byId.has(r)?`<button type="button" data-vu="mot-open" data-id="${esc(r)}">${esc(vuMotText(r))}</button>`:`<span>${esc(r)}</span>`}<button type="button" class="vu-mot-x" data-vu="mot-unfav" data-i="${i}" aria-label="Usuń z listy">${vuIcon('close')}</button></div>`).join('')||'<p class="vu-mot-sub">Dotknij serca przy myśli, żeby ją tu zapisać.</p>'}</div>
    <section class="vu-mot-box">${vuMotField('own','Własna myśl','Napisz ją swoimi słowami')}<button type="button" class="vu-mot-main" data-vu="mot-own">Dodaj własną myśl</button></section>
    <h2 class="vu-mot-ask">Moje refleksje</h2><div class="vu-mot-list">${d.hist.map(h=>`<div class="vu-mot-item vu-mot-hist"><small>${esc(vuMotDate(h))}</small><span>${esc(h.q||'')}</span>${h.note?`<p>${esc(h.note)}</p>`:''}</div>`).join('')||'<p class="vu-mot-sub">Tu pojawią się zakończone praktyki.</p>'}</div>
    <h2 class="vu-mot-ask">Przypomnienie</h2><section class="vu-mot-box vu-tr"><p>${rem?`Codziennie o ${esc(rem.replace(/^0/,''))}. Jedno zdanie, bez ponaglania.`:'Wyłączone. Wybierz porę, jeśli chcesz jedno spokojne przypomnienie dziennie.'}</p><div class="vu-mot-cats" role="group" aria-label="Pora przypomnienia">${[['','Wyłączone'],['07:00','7:00'],['12:30','12:30'],['21:00','21:00']].map(([v,l])=>`<button type="button" data-vu="mot-rem" data-v="${v}" aria-pressed="${(rem||'')===v}">${l}</button>`).join('')}</div></section>
    <h2 class="vu-mot-ask">Kolory i kopia</h2><div class="vu-mot-cats" role="group" aria-label="Kolory modułu">${VU_MOT_THEMES.map(([k,l])=>`<button type="button" data-vu="mot-theme" data-k="${k}" aria-pressed="${k===d.theme}">${l}</button>`).join('')}</div>
    <div class="vu-mot-row2"><button type="button" data-vu="mot-export">Zapisz kopię MOTIVY</button><label class="vu-mot-file">Wczytaj kopię MOTIVY<input type="file" id="vu-mot-import" accept=".json,application/json"></label>${d.hist.length?'<button type="button" class="vu-mot-del" data-vu="mot-clear">Usuń historię refleksji</button>':''}</div>
    <p class="vu-mot-sub">Notatki zostają na tym telefonie. Nie widzi ich rodzina i nie trafiają do kopii rodzinnej. Myśli służą refleksji, nie zastępują leczenia.</p>`;
}
function vuMotPage(){
  if(!vuMotOk())return vuHome();
  const u=vuMotUi,theme=vuMotData().theme,wrap=x=>`<div class="vu-mot${u.focus&&u.tab==='today'?' focus':''}" data-mot-theme="${theme}">${x}</div>`;
  const tabs=[['today','Dzisiaj'],['library','Biblioteka'],['studio','Studio'],['mine','Moje']];
  const head=vuOwnHead('MOTIVA',`<div class="vu-mot-tabs" role="group" aria-label="Części modułu">${tabs.map(([k,l])=>`<button type="button" data-vu="mot-tab" data-k="${k}" aria-pressed="${k===u.tab}">${l}</button>`).join('')}</div>`);
  if(!vuMotDb){if(!vuMotFail)vuMotLoad();return wrap(head+`<div class="vu-mot-body"><p class="vu-mot-box" role="status">${vuMotFail?'Nie udało się wczytać myśli.':'Wczytuję myśli…'}</p>${vuMotFail?'<button type="button" class="vu-mot-main" data-vu="mot-retry">Spróbuj ponownie</button>':''}</div>`);}
  const body=u.tab==='library'?vuMotLibrary():u.tab==='studio'?vuMotStudio():u.tab==='mine'?vuMotMine():vuMotToday();
  return wrap((u.focus&&u.tab==='today'?'':head)+`<div class="vu-mot-body">${u.msg?`<p class="vu-mot-box vu-mot-msg" role="status">${esc(u.msg)}</p>`:''}${body}</div>`);
}

/* ---------- działania ---------- */
function vuMotRecord(entry,key,after){
  const d=vuMotData(),note=String(vuMotUi.drafts[key]||'').trim();
  d.hist.unshift({...entry,note,at:new Date().toISOString()});if(after)after(d);
  if(!vuMotSave(d)){vuMotUi.msg=VU_MOT_FULL;return false;}
  delete vuMotUi.drafts[key];vuMotUi.msg='';return true;
}
function vuMotClick(a,t){
  if(!vuMotOk())return;
  if(a==='mot-retry'){vuMotFail=false;return render();}
  if(!vuMotDb)return;
  vuMotDraft();
  const u=vuMotUi,D=vuMotDb,store=fn=>{const d=vuMotData();fn(d);u.msg=vuMotSave(d)?'':'Brak miejsca na telefonie. Zmiana nie została zapisana.';return !u.msg;};
  const top=()=>{render();if(typeof window!=='undefined')window.scrollTo(0,0);};
  if(a==='mot-tab'){if(['today','library','studio','mine'].includes(t.dataset.k)){u.tab=t.dataset.k;u.msg='';}return top();}
  if(a==='mot-mode'){const m=D.modes.find(x=>x.id===t.dataset.id);if(m){u.mode=m.id;vuMotOpen(D.byCat.get(m.categoryId)[0].id);}return render();}
  if(a==='mot-cat'){const from=u.tab;if(vuMotCat(t.dataset.id)){const l=D.byCat.get(t.dataset.id);vuMotOpen(l[0].id);}return from==='today'?render():top();}
  if(a==='mot-open'){vuMotOpen(t.dataset.id);return top();}
  if(a==='mot-prev'||a==='mot-next'){vuMotMove(a==='mot-next'?1:-1);return render();}
  if(a==='mot-focus'){u.focus=!u.focus;return top();}
  if(a==='mot-soft'){u.soft=!u.soft;return render();}
  if(a==='mot-mean'){u.mean=!u.mean;return render();}
  if(a==='mot-refl'){u.refl=true;return render();}
  const c=vuMotCurrent();
  if(a==='mot-fav'){store(d=>{d.favs=d.favs.includes(c.id)?d.favs.filter(x=>x!==c.id):[...d.favs,c.id];});return render();}
  if(a==='mot-like'){store(d=>{if(d.ratings[c.id]===1)delete d.ratings[c.id];else d.ratings[c.id]=1;});return render();}
  if(a==='mot-skip'){if(store(d=>{d.ratings[c.id]=-1;}))vuMotMove(1);return render();}
  if(a==='mot-unskip'){store(d=>{D.byCat.get(c.categoryId).forEach(x=>{if(d.ratings[x.id]===-1)delete d.ratings[x.id];});});return render();}
  if(a==='mot-finish'){
    if(u.saved||!u.refl)return; // drugie dotknięcie nie tworzy drugiego wpisu
    const p=u.prog&&D.programs.find(x=>x.id===u.prog);let msg='Praktyka zapisana. Dziękuję za tę chwilę dla siebie.';
    if(vuMotRecord({card:c.id,q:c.text,...(p?{prog:p.id}:{})},c.id,d=>{if(p){d.plans[p.id]=Math.min(p.steps,(d.plans[p.id]||0)+1);msg=d.plans[p.id]>=p.steps?`Program „${p.name}” ukończony.`:`Praktyka zapisana. Program „${p.name}”: ${d.plans[p.id]} z ${p.steps}.`;}})){u.saved=msg;u.refl=false;u.prog=null;}
    return render();
  }
  if(a==='mot-ex'){const i=Number(t.dataset.i);if(D.exercises[i])Object.assign(u,{ex:i,flip:false,exSaved:false,msg:''});return render();}
  if(a==='mot-flip'){u.flip=!u.flip;return render();}
  if(a==='mot-ex-save'){if(u.exSaved)return;const e=D.exercises[u.ex];if(vuMotRecord({ex:e.id,q:u.flip&&e.alternative?`${e.text} → ${e.alternative}`:e.text},e.id))u.exSaved=true;return render();}
  if(a==='mot-prog'){const p=D.programs.find(x=>x.id===t.dataset.id),n=p?vuMotData().plans[p.id]||0:0;if(!p||n>=p.steps)return;vuMotOpen(p.cardIds[n],p.id);return top();}
  if(a==='mot-own'){
    const q=String(u.drafts.own||'').trim();if(!q){u.msg='Najpierw wpisz swoją myśl.';return render();}
    const ref=vuMotRef(q);if(vuMotData().favs.includes(ref)){u.msg='Ta myśl już jest na liście.';return render();}
    if(store(d=>{d.favs.push(ref);}))delete u.drafts.own;else u.msg=VU_MOT_FULL;return render();
  }
  if(a==='mot-unfav'){store(d=>{d.favs.splice(Number(t.dataset.i),1);});return render();}
  if(a==='mot-theme'){store(d=>{d.theme=t.dataset.k;});return render();}
  if(a==='mot-rem'){const v=t.dataset.v,q=vuRem();q.motiva=vuValidTime(v)?v:null;u.msg=vuRemSave(q)?'':'Nie udało się zapisać przypomnienia.';void vuPlanAlertSync(!!q.motiva).then(x=>{if(x?.granted===false){u.msg='Włącz powiadomienia dla VitaUp w ustawieniach telefonu.';render();}});return render();}
  if(a==='mot-clear')return void askConfirm({title:'Usunąć historię refleksji?',text:'Ulubione, oceny, kolory i postępy programów zostają.',yes:'Usuń historię'}).then(ok=>{if(ok){store(d=>{d.hist=[];});render();}});
  if(a==='mot-export')return void vuMotExport();
}

/* ---------- kopia: format zgodny z MOTIVA 1.0 (version 1), więc działa w obie strony ---------- */
function vuMotExportData(){
  const d=vuMotData(),D=vuMotDb,ratings={...(d.otherRatings||{})},plans={...(d.otherPlans||{})};
  for(const [k,v] of Object.entries(d.ratings))ratings[vuMotText(k)]=v;
  for(const [k,v] of Object.entries(d.plans))plans[D.programs.find(p=>p.id===k)?.name||k]=v;
  return {version:1,favs:d.favs.map(vuMotText),hist:d.hist.map(h=>({q:h.q,note:h.note||'',date:h.at?new Date(h.at).toLocaleDateString(appLocale()):h.date||'',...(h.at?{at:h.at}:{})})),ratings,plans,theme:d.theme==='vitaup'?'nature':d.theme,vitaupTheme:d.theme};
}
async function vuMotExport(){
  const file=new File([JSON.stringify(vuMotExportData(),null,2)],'motiva-kopia.json',{type:'application/json'});
  try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}
    const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){if(e?.name!=='AbortError'){vuMotUi.msg='Nie udało się zapisać kopii.';render();}}
}
// Dokłada dane z kopii, niczego nie nadpisuje. Nieznane teksty i oryginalne daty zostają bez zmian.
function vuMotMerge(d,x){
  if(!x||typeof x!=='object'||x.version!==1||!Array.isArray(x.favs)||!Array.isArray(x.hist))throw new Error('format');
  const obj=o=>o&&typeof o==='object'&&!Array.isArray(o)?o:{};let favs=0,hist=0;
  for(const q of x.favs)if(typeof q==='string'&&q.trim()){const r=vuMotRef(q);if(!d.favs.includes(r)){d.favs.push(r);favs++;}}
  const day=h=>h.at?new Date(h.at).toLocaleDateString(appLocale()):h.date||'',key=h=>JSON.stringify([h.q,h.note||'',h.at||day(h)]);
  const have=new Map();d.hist.forEach(h=>have.set(key(h),(have.get(key(h))||0)+1));
  for(const h of x.hist){if(!h||typeof h.q!=='string')continue;
    const e={q:h.q,note:String(h.note||''),...(h.at&&!isNaN(Date.parse(h.at))?{at:h.at}:{date:String(h.date||'')})},k=key(e);
    if(have.get(k)>0){have.set(k,have.get(k)-1);continue;}d.hist.push(e);hist++;}
  for(const [q,v] of Object.entries(obj(x.ratings)))if(v===1||v===-1){const c=vuMotDb.byText.get(q);if(c){if(!(c.id in d.ratings))d.ratings[c.id]=v;}else d.otherRatings={[q]:v,...(d.otherRatings||{})};}
  for(const [n,v] of Object.entries(obj(x.plans)))if(Number.isInteger(v)&&v>=0){const p=vuMotDb.programs.find(y=>y.name===n);if(p)d.plans[p.id]=Math.min(p.steps,Math.max(d.plans[p.id]||0,v));else d.otherPlans={[n]:v,...(d.otherPlans||{})};}
  return {favs,hist};
}
async function vuMotImport(file){
  if(!file||!vuMotDb)return;
  try{
    if(file.size>5e6)throw new Error('size');
    const d=vuMotData(),n=vuMotMerge(d,JSON.parse(await file.text()));
    vuMotUi.msg=vuMotSave(d)?`Kopia wczytana. Nowe ulubione: ${n.favs}, nowe refleksje: ${n.hist}. Wcześniejsze dane zostały.`:'Brak miejsca na telefonie. Kopia nie została wczytana, a dane się nie zmieniły.';
  }catch(e){vuMotUi.msg='To nie jest kopia MOTIVY. Nic nie zostało zmienione.';}
  render();if(typeof window!=='undefined')window.scrollTo(0,0);
}

if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  document.addEventListener('input',e=>{
    const t=e.target;if(t?.dataset?.motDraft){vuMotUi.drafts[t.dataset.motDraft]=String(t.value||'').slice(0,2000);return;}
    if(t?.id==='vu-mot-q'){vuMotUi.q=String(t.value||'').slice(0,80);const box=document.getElementById('vu-mot-results');if(box)box.innerHTML=vuEn()?ZdsI18n.fragment(vuMotResults()):vuMotResults();}
  });
  document.addEventListener('change',e=>{if(e.target?.id==='vu-mot-import'){vuMotDraft();void vuMotImport(e.target.files?.[0]);}});
  let sx=0,sy=0,on=false;
  document.addEventListener('touchstart',e=>{on=!!e.target.closest?.('[data-mot-swipe]')&&e.touches.length===1;if(on){sx=e.touches[0].clientX;sy=e.touches[0].clientY;}},{passive:true});
  document.addEventListener('touchend',e=>{if(!on)return;on=false;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;
    if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)&&vuMotDb&&vuMotOk()){vuMotDraft();vuMotMove(dx<0?1:-1);render();}},{passive:true});
}
