'use strict';
/* ROZWÓJ (28.12): jedno okno na cały dzień w osobistym profilu dorosłego.
   Samopoczucie, potrzeba, jeden krok dopasowany do dnia, wieczorem dwie krótkie odpowiedzi. Po tygodniu widać, co służy.
   Kierunek na 9 tygodni jest dobrowolny i aplikacja proponuje go dopiero z odpowiedzi.
   Samopoczucie to odpowiedź użytkownika, nie ocena: niczego nie diagnozujemy.
   Dane tylko na tym telefonie, osobno dla każdego profilu (VU_KI_KEY + id): bez synchronizacji, analityki i logów. */
const VU_KI_KEY='vitaup.kier.v1.',VU_KI_DAYS=63;
// Kierunek: [nazwa, kategoria MOTIVY, przeszkody]. Przeszkoda: [nazwa, kategoria, jeśli, to, mniejszy krok, inna pora].
const VU_KI_DIRS=[
  ['Konsekwencja','cat-09',[
    ['Zmęczenie po pracy','cat-05','wrócę z pracy','od razu zakładam buty','stawiam buty przy drzwiach','zadzwoni rano budzik'],
    ['Za dużo planów','cat-14','siadam rano do kawy','wybieram jedną rzecz na dziś','zapisuję jedno słowo: co dziś ważne','kończę pracę']]],
  ['Spokój','cat-01',[
    ['Szybkie reakcje','cat-10','coś mnie zdenerwuje','odpowiadam dopiero po trzech oddechach','biorę jeden spokojny oddech','otwieram trudną wiadomość'],
    ['Telefon wieczorem','cat-20','kładę się do łóżka','telefon zostaje w innym pokoju','odkładam telefon ekranem w dół','skończę kolację']]],
  ['Relacje','cat-06',[
    ['Praca w głowie','cat-10','wejdę do domu','przez 15 minut jestem tylko z bliskimi','przez 3 minuty słucham bez telefonu','siadamy do kolacji'],
    ['Pośpiech','cat-01','jemy razem posiłek','telefony leżą w innym pokoju','mój telefon zostaje w kieszeni','odwożę dziecko']]],
  ['Energia','cat-05',[
    ['Późne zasypianie','cat-20','wybije 22:30','gaszę ekran i szykuję rzeczy na rano','ustawiam budzik i odkładam telefon','skończę kolację'],
    ['Siedzenie cały dzień','cat-08','kończę spotkanie','przez 3 minuty chodzę','wstaję od biurka','kończę obiad']]],
  ['Odwaga','cat-13',[
    ['Odkładanie rozmów','cat-18','odkładam trudną rozmowę','od razu ustalam jej termin','zapisuję pierwsze zdanie tej rozmowy','zaczynam pracę'],
    ['Obawa przed oceną','cat-03','mam zdanie na spotkaniu','mówię je w pierwszych 10 minutach','zadaję jedno pytanie','ktoś pyta mnie o zdanie']]],
  ['Regeneracja','cat-20',[
    ['Brak przerw','cat-18','wybije 13:00','wychodzę na 10 minut bez telefonu','robię 2 minuty przerwy od ekranu','kończę obiad'],
    ['Praca po godzinach','cat-18','zamykam komputer','zapisuję zadania na jutro i kończę','zapisuję jedno zadanie na jutro','wychodzę z pracy']]]
];
const VU_KI_MOOD=[['Mam siłę','Masz dziś siłę.','Dobrze, wykorzystajmy to.'],['W porządku','Dzień jest w porządku.','Dobry punkt wyjścia.'],['Czuję zmęczenie','Czujesz zmęczenie.','Rozumiem. Dziś coś lekkiego.'],['Czuję napięcie','Czujesz napięcie.','Rozumiem. Najpierw trochę luzu.'],['Przytłacza mnie to','Dużo Cię dziś przytłacza.','Rozumiem. Dziś wystarczy naprawdę mało.']];
// Potrzeba: [nazwa, zdanie, kategorie MOTIVY, pasujący kierunek (VU_KI_DIRS), kroki, małe kroki]. Krok z „*” prowadzi do ćwiczenia oddechu.
const VU_KI_NEED=[
  ['Odpocząć','Potrzebujesz odpoczynku.',['cat-20','cat-05'],5,
    ['Wyjdź na 20 minut bez telefonu.','Połóż się dziś 30 minut wcześniej.','Zjedz jeden posiłek powoli, bez ekranu.','Weź ciepły prysznic przed snem.','Zostaw jedną sprawę na jutro i zapisz ją.'],
    ['Odłóż telefon na 10 minut i usiądź w ciszy.','Połóż się na 5 minut bez ekranu.','Wypij szklankę wody przy oknie.','Zrób 3 minuty przerwy od ekranu.','Rozluźnij barki i szczękę na minutę.']],
  ['Uspokoić głowę','Potrzebujesz spokoju.',['cat-01','cat-10'],1,
    ['Zrób 5 minut spokojnego oddechu.*','Zapisz trzy rzeczy, które krążą Ci po głowie.','Idź na 15 minut spokojnego spaceru.','Odłóż trudną odpowiedź do jutra rana.','Wyłącz powiadomienia na godzinę.'],
    ['Weź trzy wolne oddechy.*','Zapisz jedną rzecz, która Cię męczy.','Nazwij w myślach to, co czujesz.','Popatrz przez minutę w dal za oknem.','Odłóż telefon ekranem w dół na 10 minut.']],
  ['Ruszyć coś z miejsca','Chcesz ruszyć coś z miejsca.',['cat-08','cat-09'],0,
    ['Poświęć 25 minut najważniejszej sprawie.','Umów termin tego, co odkładasz.','Zrób teraz jedną trudną, ale krótką rzecz.','Rusz się przez 20 minut, potem wróć do zadania.','Przygotuj wieczorem wszystko na rano.'],
    ['Zajmij się jedną sprawą przez 5 minut.','Zapisz tylko pierwszy ruch.','Uporządkuj jedną rzecz na biurku.','Wyślij jedną krótką wiadomość, którą odkładasz.','Wybierz jedną rzecz na jutro.']],
  ['Pobyć z bliskimi','Potrzebujesz bliskości.',['cat-06','cat-07'],2,
    ['Zjedz kolację bez telefonów.','Zaproponuj wspólny spacer.','Zadzwoń do kogoś, z kim dawno nie było rozmowy.','Spędź 20 minut na tym, co wybierze bliska osoba.','Podziękuj komuś za konkretną rzecz.'],
    ['Zapytaj bliską osobę, jak minął jej dzień.','Usiądź z kimś na 5 minut.','Wyślij komuś jedno ciepłe zdanie.','Przywitaj bliskich bez telefonu w ręku.','Powiedz komuś, że masz dziś trudniejszy dzień.']]
];
const VU_KI_AFTER=[['Lepiej',1,'Zapamiętaj ten krok. Warto do niego wracać.'],['Tak samo',0,'W porządku. Nie każdy krok od razu zmienia nastrój.'],['Gorzej',-1,'Dzięki za szczerość. Jutro krok będzie mniejszy.']];
const VU_KI_RES=[
  ['Nie dziś',['Szczera odpowiedź też jest krokiem. Jeden dzień niczego nie przekreśla.','W porządku. Jutro ten sam plan czeka od nowa.'],'Co stanęło na drodze?'],
  ['Trochę',['Część kroku to też krok. Jutro łatwiej będzie zacząć.','Początek jest za Tobą. To on bywa najtrudniejszy.'],'Co pozwoliło zacząć?'],
  ['Udało się',['Tak buduje się zmiana. Jeden zwykły dzień po drugim.','Plan zadziałał, bo to Ty go wykonujesz. Zapamiętaj ten moment.','Kolejny dzień, w którym dotrzymujesz sobie słowa.'],'Co dziś pomogło?']
];
const vuKi={};
function vuKiReset(){
  for(const k of Object.keys(vuKi))delete vuKi[k];
  Object.assign(vuKi,{set:null,k:0,eve:null,week:null,edit:false,msg:'',drafts:{}});
}
vuKiReset();

/* ---------- dane ---------- */
function vuKiData(id=state.meId){
  let o={};try{o=JSON.parse(localStorage.getItem(VU_KI_KEY+id)||'{}')||{};}catch(e){o={};}
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
  o=obj(o);const c=obj(o.cur),ok=typeof c.dir==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(c.start)&&c.when&&c.then;
  const cur=ok?{...c,weeks:obj(c.weeks)}:null,since=/^\d{4}-\d{2}-\d{2}$/.test(o.since||'')?o.since:cur?.start||null;
  return {...o,v:1,cur,since,weeks:obj(o.weeks),days:obj(o.days),past:Array.isArray(o.past)?o.past:[]};
}
function vuKiSave(d){try{localStorage.setItem(VU_KI_KEY+state.meId,JSON.stringify(d));return true;}catch(e){return false;}}
const VU_KI_FULL='Brak miejsca na telefonie. Zmiana nie została zapisana, tekst został w polu.';
const vuKiPlan=c=>`Jeśli ${c.when}, to ${c.then}.`;
const vuKiObs=c=>VU_KI_DIRS.find(x=>x[0]===c.dir)?.[2].find(x=>x[0]===c.obs)||null;
// Trzy części kręgu: samopoczucie (dawniej trzy myśli), krok, wieczór.
const vuKiParts=x=>x?(x.m!=null||x.read?1:0)+(x.took?1:0)+(x.res!=null?1:0):0;
const vuKiStage=x=>x.res!=null?(x.m!=null&&x.after==null?4:5):x.took?3:x.m==null?0:x.n==null?1:2;
function vuKiNo(iso,c){return Math.round((new Date(iso+'T12:00:00')-new Date(c.start+'T12:00:00'))/864e5);}
// Krąg i jego waga w wyniku dnia liczą się dopiero od pierwszej odpowiedzi, więc starsze dni się nie zmieniają.
function vuKiRing(iso){
  if(!vuOwnPl())return null;const d=vuKiData(),n=vuKiParts(d.days[iso]);
  return {f:n/3,n,on:!!(n||d.since&&iso>=d.since&&iso<=dayKey())};
}
function vuKiStats(c,days,to=dayKey()){
  const out=[];for(let i=0;i<VU_KI_DAYS;i++){const iso=vuTrAdd(c.start,i),x=iso<=to?days[iso]:null;out.push({iso,res:x&&x.res!=null?x.res:null,past:iso<to||iso===to&&x?.res!=null});}
  return {all:out,ok:out.filter(x=>x.res===2).length,some:out.filter(x=>x.res===1).length,n:out.filter(x=>x.past).length};
}

/* ---------- krok na dziś ---------- */
// Pomijamy karty odrzucone w MOTIVIE i te, które są tylko dłuższym wariantem tej samej myśli.
function vuKiPool(cats){
  const r=vuMotData().ratings,out=[];
  for(const c of cats)for(const x of vuMotDb.byCat.get(c)||[])if(r[x.id]!==-1&&!x.variant)out.push(x);
  return out.length?out:vuMotDb.byCat.get(cats[0]);
}
const vuKiDayNo=iso=>Math.round(Date.parse(iso+'T12:00:00Z')/864e5);
function vuKiThought(iso,n){
  if(!vuMotDb){if(!vuMotFail)vuMotLoad();return '';}
  const p=vuKiPool(VU_KI_NEED[n][2]);return p[vuKiDayNo(iso)%p.length].text;
}
// Mniejszy krok przy zmęczeniu, napięciu i przytłoczeniu oraz dzień po tym, jak krok nie pomógł.
const vuKiSmall=(d,iso,x)=>x.m>=2||d.days[vuTrAdd(iso,-1)]?.after===-1;
function vuKiSteps(d,iso,x){
  const N=VU_KI_NEED[x.n],small=vuKiSmall(d,iso,x),list=N[small?5:4],o=vuKiDayNo(iso)%list.length,out=[...list.slice(o),...list.slice(0,o)].map(t=>({text:t.replace('*',''),calm:t.endsWith('*')}));
  const c=d.cur;if(c&&vuKiNo(iso,c)<VU_KI_DAYS&&VU_KI_DIRS[N[3]][0]===c.dir)out.unshift({text:vuKiPlan(small?{when:c.when,then:vuKiObs(c)?.[4]||c.then}:c),plan:true});
  return out;
}
const vuKiHelped=(d,text)=>Object.values(d.days).some(x=>x?.step===text&&x.after===1);
// Co służy: ostatnie 28 dni, osobno dla każdej potrzeby. Wniosek dopiero od trzech dni w grupie.
function vuKiServe(d,to=dayKey()){
  const rows=VU_KI_NEED.map((x,i)=>({i,name:x[0],n:0,ok:0}));let all=0;
  for(let k=0;k<28;k++){const x=d.days[vuTrAdd(to,-k)];if(!x||x.after==null||!rows[x.n])continue;all++;rows[x.n].n++;if(x.after===1)rows[x.n].ok++;}
  const list=rows.filter(x=>x.n).sort((a,b)=>b.ok/b.n-a.ok/a.n||b.n-a.n),best=list.find(x=>x.n>=3&&x.ok/x.n>=.5)||null;
  return {all,list,best};
}
// Trzy kolejne dni z odpowiedzią „Przytłacza mnie to”.
function vuKiHeavy(d,iso=dayKey()){let n=0;for(let k=0;k<6&&n<3;k++){const m=d.days[vuTrAdd(iso,-k)]?.m;if(m==null)continue;if(m!==4)return false;n++;}return n>=3;}

/* ---------- karta w „Mój dzień” ---------- */
function vuKiPrevSunday(iso){return vuTrAdd(iso,-(vuTrWd(iso)+1));}
// Podsumowanie: w niedzielę, a kto nie zdąży, ma jeszcze poniedziałek i wtorek.
function vuKiWeekDue(d,iso=dayKey()){
  const from=d.cur?.start||d.since,weeks=d.cur?d.cur.weeks:d.weeks;if(!from)return null;const wd=vuTrWd(iso),sun=wd===6?iso:wd<2?vuKiPrevSunday(iso):null;if(!sun)return null;
  const mon=vuTrAdd(sun,-6);if(weeks[mon])return null;
  let n=0;for(let i=0;i<7;i++){const x=vuTrAdd(mon,i);if(x>=from&&d.days[x]?.res!=null)n++;}
  return n>=3?mon:null;
}
function vuKiHome(){
  if(!vuOwnPl()||journalKey()!==dayKey())return '';
  const d=vuKiData(),c=d.cur,iso=dayKey(),card=(small,title,btn,extra='')=>`<section class="vu-ki-card"><small>${esc(small)}</small><strong>${esc(title)}</strong>${extra}${btn}</section>`;
  const go=(p,l,x='')=>`<button type="button" class="vu-ki-go" data-vu="page" data-page="${p}"${x}>${l}</button>`;
  if(c&&vuKiNo(iso,c)>=VU_KI_DAYS)return card('9 tygodni za Tobą',c.letter?'List od Ciebie sprzed 9 tygodni już czeka.':'Zobacz swoją drogę i wybierz, co dalej.',go('grow-road','Zobacz'));
  const x=d.days[iso]||{},y=vuTrAdd(iso,-1),py=d.days[y],mon=vuKiWeekDue(d),links=[],st=vuKiStage(x);
  if(py?.took&&py.res==null&&d.since&&y>=d.since)links.push(`<button type="button" data-vu="ki-yest">Wczoraj zostało bez odpowiedzi${vuIcon('chevron')}</button>`);
  if(mon)links.push(`<button type="button" data-vu="page" data-page="grow-week">Podsumowanie tygodnia, 3 minuty${vuIcon('chevron')}</button>`);
  if(d.since)links.push(`<button type="button" data-vu="page" data-page="grow-road">${c?`${esc(c.dir)}: tydzień ${Math.floor(vuKiNo(iso,c)/7)+1} z 9`:'Co mi służy'}${vuIcon('chevron')}</button>`);
  const main=[()=>card('Rozwój, pół minuty','Jak się dziś czujesz?',go('grow','Odpowiadam')),()=>card('Rozwój','Czego dziś najbardziej potrzebujesz?',go('grow','Wybieram')),()=>card('Rozwój','Krok dopasowany do dnia już czeka.',go('grow','Zobacz krok')),
    ()=>card('Krok na dziś',x.step||(c?vuKiPlan(c):''),go('grow','Jak poszło?')),()=>card('Ostatnie pytanie na dziś','Jak czujesz się teraz?',go('grow','Odpowiadam')),()=>card('Krąg zamknięty',vuTrPick(VU_KI_RES[x.res][1],iso),'')][st]();
  return links.length?main.replace('</section>',`<div class="vu-ki-links">${links.join('')}</div></section>`):main;
}

/* ---------- ekrany ---------- */
const vuKiWrap=(title,body)=>`<div class="vu-mot vu-tr vu-ki" data-mot-theme="vitaup">${vuOwnHead(title)}<div class="vu-mot-body">${vuKi.msg?`<p class="vu-mot-box vu-mot-msg" role="status">${esc(vuKi.msg)}</p>`:''}${body}</div></div>`;
const vuKiChip=(act,i,label,on)=>`<button type="button" data-vu="${act}" data-i="${i}" aria-pressed="${on}">${esc(label)}</button>`;
function vuKiFields(w,t){return `<label class="vu-mot-field">Jeśli…<input type="text" data-ki="when" maxlength="80" value="${esc(vuKi.drafts.when??w)}"></label><label class="vu-mot-field">to…<input type="text" data-ki="then" maxlength="100" value="${esc(vuKi.drafts.then??t)}"></label>`;}
function vuKiSetPage(){
  if(!vuOwnPl())return vuHome();
  const s=vuKi.set||(vuKi.set={d:0,o:0,rem:true}),D=VU_KI_DIRS[s.d],o=D[2][s.o],cur=vuKiData().cur;
  return vuKiWrap('Kierunek',`<h2 class="vu-ki-h">Nad czym chcesz popracować przez 9 tygodni?</h2><p class="vu-mot-sub">Kierunek nie jest konieczny. Dzienny krok działa także bez niego.</p><div class="vu-ki-chips" role="group" aria-label="Kierunek">${VU_KI_DIRS.map((x,i)=>vuKiChip('ki-dir',i,x[0],i===s.d)).join('')}</div>
    <h2 class="vu-ki-h">Co zwykle przeszkadza?</h2><div class="vu-ki-chips" role="group" aria-label="Przeszkoda">${D[2].map((x,i)=>vuKiChip('ki-obs',i,x[0],i===s.o)).join('')}</div>
    <section class="vu-ki-plan"><small>Twój plan</small>${vuKi.edit?vuKiFields(o[2],o[3]):`<strong aria-live="polite">${esc(vuKiPlan({when:o[2],then:o[3]}))}</strong>`}<p>Mały krok w konkretnej chwili dnia. Im prostszy, tym częściej się uda.</p>
      <div><button type="button" class="vu-ki-dark" data-vu="ki-start">Zaczynam</button><button type="button" data-vu="ki-edit">${vuKi.edit?'Przywróć':'Zmień'}</button></div></section>
    <section class="vu-mot-box"><button type="button" class="vu-tr-sw" role="switch" aria-checked="${s.rem}" data-vu="ki-remset"><span><strong>Przypominaj rano i wieczorem</strong><small>O 7:00 pytanie o samopoczucie, o 20:30, jak poszło</small></span><i aria-hidden="true"></i></button></section>
    ${cur?`<p class="vu-mot-sub">Teraz trwa: ${esc(cur.dir)}. Nowy start przeniesie go do historii.</p>`:''}<p class="vu-mot-sub">Twoje odpowiedzi i zapiski zostają tylko na tym telefonie.</p>`);
}
// Jedno okno: zawsze pokazuje tylko to, co jest teraz do zrobienia.
function vuKiDayPage(){
  if(!vuOwnPl())return vuHome();
  const d=vuKiData(),c=d.cur,iso=vuKi.eve?.iso||dayKey(),past=iso!==dayKey(),x=d.days[iso]||{},st=past&&x.res==null?3:vuKiStage(x),parts=[x.m!=null||x.read,x.took,x.res!=null];
  const bar=`<div class="vu-ki-stage" role="img" aria-label="${['Samopoczucie','Krok','Wieczór'].filter((_,i)=>parts[i]).length} z 3">${['Samopoczucie','Krok','Wieczór'].map((l,i)=>`<span class="${parts[i]?'on':''}"><i></i>${l}</span>`).join('')}</div>`;
  const opts=(act,list,cls='')=>`<div class="vu-ki-opts ${cls}">${list.map((l,i)=>`<button type="button" data-vu="${act}" data-i="${i}">${esc(l)}</button>`).join('')}</div>`,q=(t,s='')=>`<div class="vu-ki-q">${s?`<p>${esc(s)}</p>`:''}<h2 aria-live="polite">${esc(t)}</h2></div>`;
  const back=vuKi.eve?'':`<button type="button" class="vu-mot-text" data-vu="ki-back">Wróć</button>`,step=x.step||(c?vuKiPlan(c):''),calm=/oddech/.test(step)?'<button type="button" class="vu-mot-link" data-vu="page" data-page="calm"><span><strong>Otwórz ćwiczenie oddechu</strong><small>Prowadzi krok po kroku</small></span>'+vuIcon('chevron','vu-arrow')+'</button>':'';
  const heavy=!past&&st>=1&&vuKiHeavy(d)?'<section class="vu-mot-box"><h3>Od kilku dni jest Ci ciężko</h3><p>Nie musisz dźwigać tego w pojedynkę. Porozmawiaj z kimś bliskim, z lekarzem albo psychologiem. Jeśli potrzebujesz pomocy od razu, zadzwoń pod 112.</p></section>':'';
  let body='';
  if(st===0)body=q('Jak się dziś czujesz?',d.since?'':'Pół minuty rano i chwila wieczorem. Odpowiedzi zostają tylko na tym telefonie.')+opts('ki-mood',VU_KI_MOOD.map(m=>m[0]));
  if(st===1)body=q('Czego dziś najbardziej potrzebujesz?',VU_KI_MOOD[x.m][2])+opts('ki-need',VU_KI_NEED.map(n=>n[0]))+back;
  if(st===2){
    const list=vuKiSteps(d,iso,x),s=list[vuKi.k%list.length],small=vuKiSmall(d,iso,x),th=vuKiThought(iso,x.n);
    body=`<section class="vu-ki-say step"><small>Krok na dziś</small><strong aria-live="polite">${esc(s.text)}</strong><p><span>${esc(VU_KI_MOOD[x.m][1])}</span> <span>${esc(VU_KI_NEED[x.n][1])}</span>${small?' <span>Dlatego krok jest mały.</span>':''}${s.plan?' <span>To krok z Twojego kierunku.</span>':''}${vuKiHelped(d,s.text)?' <span>Ostatnio po nim było Ci lepiej.</span>':''}</p><div><button type="button" data-vu="ki-other">Pokaż inny</button><button type="button" class="vu-ki-dark" data-vu="ki-take">Biorę ten krok</button></div></section>${th?`<section class="vu-mot-box vu-ki-th"><small>Myśl na drogę</small><p>${esc(th)}</p></section>`:''}${back}`;
  }
  if(st===3)body=`<section class="vu-mot-box"><p class="vu-mot-sub">${past?'Wczorajszy krok':'Krok na dziś'}</p><strong class="vu-ki-step">${esc(step)}</strong></section>${past?'':calm}`+q('Jak poszło?',past||vuTrNow()>=17*60?'Liczy się odpowiedź, nie wynik.':'Zrób krok, a potem wróć tu z odpowiedzią.')+opts('ki-res',[2,1,0].map(i=>VU_KI_RES[i][0]),'three')+(past||vuRem().grow?'':`<section class="vu-mot-box">${vuTrSwitch('grow','Przypominaj rano i wieczorem','O 7:00 pytanie o samopoczucie, o 20:30, jak poszło',false)}</section>`);
  if(st===4)body=`<section class="vu-ki-ans r${x.res}"><strong>${esc(vuTrPick(VU_KI_RES[x.res][1],iso))}</strong></section>`+q('Jak czujesz się teraz w porównaniu z rankiem?')+opts('ki-after',VU_KI_AFTER.map(a=>a[0]),'three');
  if(st===5){
    const a=VU_KI_AFTER.find(y=>y[1]===x.after),mon=!past&&vuKiWeekDue(d);
    body=`<section class="vu-ki-ans r${x.res}"><strong aria-live="polite">${esc(a?a[2]:vuTrPick(VU_KI_RES[x.res][1],iso))}</strong><label class="vu-mot-field">${esc(VU_KI_RES[x.res][2])}<input type="text" data-ki="note" maxlength="300" placeholder="Jedno zdanie, jeśli chcesz" value="${esc(vuKi.drafts.note??x.note??'')}"></label><button type="button" class="vu-ki-dark" data-vu="ki-done">Gotowe na dziś</button></section>${mon?'<button type="button" class="vu-mot-main" data-vu="page" data-page="grow-week">Podsumowanie tygodnia</button>':''}<button type="button" class="vu-mot-text" data-vu="ki-redo">Zmień odpowiedź</button>`;
  }
  return vuKiWrap('Rozwój',bar+heavy+body+(d.since&&!past?`<button type="button" class="vu-mot-link" data-vu="page" data-page="grow-road"><span><strong>Moja droga</strong><small>Co mi służy, postęp i przypomnienia</small></span>${vuIcon('chevron','vu-arrow')}</button>`:''));
}
function vuKiServeCard(d){
  const S=vuKiServe(d),b=S.best,D=b&&VU_KI_DIRS[VU_KI_NEED[b.i][3]];if(!d.since)return '';
  return `<section class="vu-mot-box"><h3>Co mi służy</h3>${S.list.length?`<div class="vu-ki-serve">${S.list.map(x=>`<div><span>${esc(x.name)}</span><b>lepiej w ${x.ok} z ${x.n}</b><i aria-hidden="true"><em style="width:${Math.round(100*x.ok/x.n)}%"></em></i></div>`).join('')}</div>`:''}<p>${b?'To Twoje obserwacje z ostatnich 4 tygodni, nie reguła.':'Potrzeba jeszcze kilku dni z odpowiedzią, żeby coś było widać.'}</p></section>`+
    (b&&!d.cur&&S.all>=5?`<section class="vu-ki-plan"><small>Propozycja kierunku na 9 tygodni</small><strong>${esc(D[0])}</strong><p>Po takich krokach czujesz się lepiej najczęściej. Możesz oprzeć na nich jeden stały nawyk.</p><div><button type="button" class="vu-ki-dark" data-vu="ki-fit" data-i="${VU_KI_NEED[b.i][3]}">Zobacz plan</button></div></section>`:'');
}
// Ostatnie 14 dni samopoczucia: wyższy słupek to lżejszy dzień.
function vuKiMoodCard(d){
  const L=Array.from({length:14},(_,i)=>{const iso=vuTrAdd(dayKey(),i-13);return {iso,m:d.days[iso]?.m};});if(L.filter(x=>x.m!=null).length<2)return '';
  return `<section class="vu-mot-box"><h3>Samopoczucie, 14 dni</h3><div class="vu-ki-mood" role="img" aria-label="Samopoczucie, 14 dni">${L.map(x=>`<i class="${x.m==null?'none':''}" style="height:${x.m==null?6:20+(4-x.m)*14}px"></i>`).join('')}</div><p class="vu-mot-sub">Wyższy słupek to lżejszy dzień.</p></section>`;
}
// Zależność pokazujemy tylko przy co najmniej 3 dniach w grupie i wyraźnie jako obserwację, nie regułę.
function vuKiInsight(mon,days,start){
  const log=vuSleepData().log,g=[['Po nocach z co najmniej 7 godzinami snu',iso=>log[iso]&&vuSleepLen(log[iso].bed,log[iso].wake)>=420],['W dni z ruchem',iso=>vuMinutes(vuDayData(iso))>=10],['W dni z celem na wodę',iso=>vuWater(vuDayData(iso))>=WATER_GOAL]];
  for(const [l,f] of g){let n=0,k=0,on=0,ok=0;for(let i=0;i<7;i++){const iso=vuTrAdd(mon,i),r=days[iso]?.res;if(iso<start||r==null)continue;if(f(iso)){n++;if(r===2)k++;}else{on++;if(r===2)ok++;}}
    if(n>=3&&on&&k/n>ok/on)return `${l} krok udał się w ${k} z ${n} dni, w pozostałe w ${ok} z ${on}. To jeden tydzień, więc obserwuj dalej.`;}
  return '';
}
function vuKiWeekPage(){
  const d=vuKiData(),c=d.cur;if(!vuOwnPl())return vuHome();
  const mon=vuKiWeekDue(d);if(!mon)return vuKiRoadPage();
  const from=c?.start||d.since;
  const wk=Array.from({length:7},(_,i)=>{const iso=vuTrAdd(mon,i);return {iso,r:iso>=from?d.days[iso]?.res??null:null};}),ok=wk.filter(x=>x.r===2).length,n=wk.filter(x=>x.r!=null).length,o=vuKiObs(c);
  const notes=wk.map(x=>d.days[x.iso]?.note).filter(Boolean).slice(-3);
  const head=`<section class="vu-mot-box"><div class="vu-ki-row"><h3>Udane dni</h3><strong>${ok} z ${n}</strong></div><div class="vu-ki-week">${wk.map((x,i)=>`<span class="r${x.r==null?'x':x.r}" aria-label="${VU_TR_DAYS_L[i]}: ${x.r==null?'bez odpowiedzi':VU_KI_RES[x.r][0]}"><i>${x.r===2?vuIcon('check'):x.r===1?'–':''}</i>${VU_TR_DAYS[i]}</span>`).join('')}</div></section>${vuKiServeCard(d)}${vuKiMoodCard(d)}
    ${(t=>t?`<section class="vu-mot-box"><h3>Co widać w Twoim dniu</h3><p>${esc(t)}</p></section>`:'')(vuKiInsight(mon,d.days,from))}${notes.length?`<section class="vu-mot-box"><h3>Twoje słowa</h3>${notes.map(x=>`<p>${esc(x)}</p>`).join('')}</section>`:''}`;
  if(!c)return vuKiWrap('Twój tydzień',head+'<button type="button" class="vu-mot-main" data-vu="ki-week">Zamykam tydzień</button>');
  const low=ok/n<.5,w=vuKi.week||(vuKi.week={k:low&&o&&c.then!==o[4]?1:0}),plans=[{when:c.when,then:c.then},{when:c.when,then:o?.[4]||c.then},{when:o?.[5]||c.when,then:c.then}],p=plans[w.k];
  const fields=vuKi.edit||w.k>0&&!o,say=[low?'Krok jeszcze nie wszedł w rytm. Spróbuj mniejszego albo innej pory.':'To działa. Zostaw i daj mu czas.','Mniejszy krok łatwiej powtórzyć. O to teraz chodzi.','Ta sama rzecz, lepsza chwila.'][w.k];
  return vuKiWrap('Twój tydzień',head+`<h2 class="vu-ki-h">Co robimy w tym tygodniu?</h2><div class="vu-ki-chips three" role="group" aria-label="Decyzja">${['Zostaje','Mniejszy','Inna pora'].map((l,i)=>vuKiChip('ki-dec',i,l,i===w.k)).join('')}</div>
    <section class="vu-ki-plan"><small>${esc(say)}</small>${fields?vuKiFields(p.when,p.then):`<strong aria-live="polite">${esc(vuKiPlan(p))}</strong>`}<div><button type="button" class="vu-ki-dark" data-vu="ki-week">Biorę ten plan</button>${w.k>0&&!o?'':`<button type="button" data-vu="ki-edit">${vuKi.edit?'Przywróć':'Zmień'}</button>`}</div></section>`);
}
function vuKiRoadPage(){
  const d=vuKiData(),c=d.cur;if(!vuOwnPl())return vuHome();if(!d.since)return vuKiDayPage();
  // Bez kierunku mapa pokazuje bieżące 9 tygodni od pierwszej odpowiedzi.
  const iso=dayKey(),base=c||{start:vuTrAdd(d.since,Math.floor(Math.max(0,vuKiNo(iso,{start:d.since}))/VU_KI_DAYS)*VU_KI_DAYS)},S=vuKiStats(base,d.days),no=vuKiNo(iso,base),end=vuTrAdd(base.start,VU_KI_DAYS),fin=!!c&&no>=VU_KI_DAYS,date=x=>new Date(x+'T12:00:00').toLocaleDateString(appLocale(),{day:'numeric',month:'long'});
  const cells=S.all.map((x,i)=>(i%7?'':`<b>${i/7+1}</b>`)+`<i class="${x.iso===iso?'now ':''}${x.res!=null?'r'+x.res:x.past?'rx':''}"></i>`).join('');
  const letter=!c?'':c.letter?fin?`<section class="vu-ki-letter"><small>List od Ciebie, ${esc(date(c.start))}</small><p class="open">${esc(c.letter)}</p></section>`:`<section class="vu-ki-letter"><small>List do siebie</small><strong>Otworzy się ${esc(date(end))}.</strong></section>`:
    fin?'':`<section class="vu-mot-box"><h3>List do siebie</h3><p class="vu-mot-sub">Napisz, po co to robisz i jak chcesz się czuć za 9 tygodni. Otworzy się ${esc(date(end))}.</p><textarea data-ki="letter" rows="4" maxlength="2000" aria-label="List do siebie">${esc(vuKi.drafts.letter||'')}</textarea><button type="button" class="vu-mot-main" data-vu="ki-letter">Zapieczętuj list</button></section>`;
  const rem=vuRem();
  return vuKiWrap(c?.dir||'Moja droga',`${fin?`<section class="vu-ki-ans r2"><strong>9 tygodni za Tobą. Udane dni: ${S.ok}.</strong><p>Utrzymaj ten kierunek albo wybierz następny. Zdobyte nawyki zostają z Tobą.</p><button type="button" class="vu-ki-dark" data-vu="ki-again">Kolejne 9 tygodni z tym planem</button><button type="button" data-vu="page" data-page="grow-set">Wybieram następny kierunek</button></section>`:''}
    ${vuKiServeCard(d)}${vuKiMoodCard(d)}<section class="vu-mot-box"><div class="vu-ki-num"><strong>${S.ok}</strong><span>${vuTrPl(S.ok,'udany dzień','udane dni','udanych dni')} z ${S.n}</span></div><div class="vu-ki-map" role="img" aria-label="63 dni: udane ${S.ok}, częściowo ${S.some}">${cells}</div><div class="vu-ki-key" aria-hidden="true"><span><i class="r2"></i>udało się</span><span><i class="r1"></i>trochę</span><span><i class="r0"></i>nie dziś</span></div><p>${S.n&&!fin?'Opuszczony dzień niczego nie kasuje. Liczy się powrót.':fin?'':'Dziś pierwszy dzień. Jedna kratka na raz.'}</p></section>
    ${fin||!c?'':`<section class="vu-mot-box"><h3>Twój plan</h3><strong class="vu-ki-step">${esc(vuKiPlan(c))}</strong></section>`}${letter}
    <section class="vu-mot-box">${vuTrSwitch('grow','Przypominaj rano i wieczorem','O 7:00 pytanie o samopoczucie, o 20:30, jak poszło',rem.grow)}</section>
    ${d.past.length?`<section class="vu-mot-box"><h3>Wcześniejsze kierunki</h3>${d.past.slice().reverse().map(x=>`<p><b>${esc(x.dir)}</b>, od ${esc(date(x.start))}. Udane dni: ${Number(x.ok)||0} z ${Number(x.n)||0}.</p>${x.letter?`<details><summary>Twój list</summary><p>${esc(x.letter)}</p></details>`:''}`).join('')}</section>`:''}
    <button type="button" class="vu-mot-text" data-vu="page" data-page="motiva">Więcej myśli w MOTIVIE</button>${fin?'':'<button type="button" class="vu-mot-text" data-vu="page" data-page="grow-set">'+(c?'Zmień kierunek':'Wybierz kierunek na 9 tygodni')+'</button>'}`);
}

/* ---------- działania ---------- */
function vuKiCapture(){if(typeof document!=='undefined'&&document.querySelectorAll)document.querySelectorAll('[data-ki]').forEach(el=>{vuKi.drafts[el.dataset.ki]=String(el.value||'');});}
function vuKiArchive(d){
  const c=d.cur;if(!c)return;const S=vuKiStats(c,d.days);
  if(S.all.some(x=>x.res!=null)||c.letter)d.past.push({dir:c.dir,start:c.start,end:dayKey(),when:c.when,then:c.then,ok:S.ok,n:S.n,...(c.letter?{letter:c.letter}:{})});
}
// Własny plan: bez podwójnego „jeśli”, „to” i kropki na końcu.
function vuKiClean(s,w){return String(s||'').trim().replace(w,'').replace(/[.,\s]+$/,'').trim();}
function vuKiEdited(base){
  if(!vuKi.edit&&vuKi.drafts.when===undefined)return base;
  const when=vuKiClean(vuKi.drafts.when,/^jeśli\s+/i),then=vuKiClean(vuKi.drafts.then,/^to\s+/i);return when&&then?{when,then}:null;
}
function vuKiClick(a,t){
  if(!vuOwnPl())return;
  vuKiCapture();vuKi.msg='';
  const d=vuKiData(),c=d.cur,iso=dayKey(),i=Number(t.dataset.i),s=vuKi.set,day=k=>(d.days[k]||={}),now=vuKi.eve?.iso||iso;
  const save=()=>{if(vuKiSave(d))return true;vuKi.msg=VU_KI_FULL;return false;},clear=()=>{vuKi.edit=false;delete vuKi.drafts.when;delete vuKi.drafts.then;};
  const start=p=>{vuKiArchive(d);d.cur={...p,start:iso,weeks:{}};d.since||=iso;};
  if(a==='ki-dir'&&s&&VU_KI_DIRS[i]){Object.assign(s,{d:i,o:0});clear();return render();}
  if(a==='ki-obs'&&s&&VU_KI_DIRS[s.d][2][i]){s.o=i;clear();return render();}
  if(a==='ki-remset'&&s){s.rem=!s.rem;return render();}
  if(a==='ki-edit'){if(vuKi.edit)clear();else{clear();vuKi.edit=true;}return render();}
  if(a==='ki-start'&&s){
    const D=VU_KI_DIRS[s.d],o=D[2][s.o],p=vuKiEdited({when:o[2],then:o[3]});if(!p){vuKi.msg='Uzupełnij oba pola planu.';return render();}
    const run=()=>{start({dir:D[0],obs:o[0],...p});if(!save())return render();
      const r=vuRem();r.grow=s.rem;vuRemSave(r);vuKiReset();void vuPlanAlertSync(s.rem).then(q=>{if(q?.granted===false){vu.notice='Włącz powiadomienia dla VitaUp w ustawieniach telefonu.';render();}});vuGo('grow');};
    if(c&&vuKiNo(iso,c)<VU_KI_DAYS&&vuKiNo(iso,c)>0)return void askConfirm({title:'Zacząć nowy kierunek?',text:`„${c.dir}” trafi do historii razem z wynikiem i listem.`,yes:'Zaczynam nowy'}).then(ok=>{if(ok)run();});
    return run();
  }
  if(a==='ki-fit'&&VU_KI_DIRS[i]){vuGo('grow-set');vuKi.set={d:i,o:0,rem:vuRem().grow};return render();}
  if(a==='ki-mood'&&VU_KI_MOOD[i]&&now===iso){const x=day(iso);if(vuKiStage(x)>1)return;x.m=i;d.since||=iso;vuKi.k=0;if(!save())delete vuKi.k;return render();}
  if(a==='ki-need'&&VU_KI_NEED[i]&&d.days[iso]?.m!=null){const x=day(iso);if(vuKiStage(x)>2)return;x.n=i;vuKi.k=0;save();return render();}
  if(a==='ki-back'&&d.days[iso]){const x=d.days[iso],st=vuKiStage(x);if(st===2)delete x.n;else if(st===1)delete x.m;else return;save();return render();}
  if(a==='ki-other'){vuKi.k=(vuKi.k||0)+1;return render();}
  if(a==='ki-take'){const x=day(iso);if(vuKiStage(x)!==2)return;const l=vuKiSteps(d,iso,x);x.took=true;x.step=l[(vuKi.k||0)%l.length].text;save();vuKi.k=0;void vuPlanAlertSync();return render();}
  if(a==='ki-yest'){const y=vuTrAdd(iso,-1);if(d.days[y]?.took&&d.days[y].res==null){vuGo('grow');vuKi.eve={iso:y};return render();}return;}
  if(a==='ki-res'&&[0,1,2].includes(i)){const x=d.days[now];if(!x?.took||x.res!=null)return;x.res=2-i;x.step||=c?vuKiPlan(c):'';save();void vuPlanAlertSync();return render();}
  if(a==='ki-after'&&VU_KI_AFTER[i]){const x=d.days[now];if(!x||vuKiStage(x)!==4)return;x.after=VU_KI_AFTER[i][1];save();return render();}
  if(a==='ki-done'){const x=d.days[now];if(!x)return;const note=String(vuKi.drafts.note||'').trim().slice(0,300);if(note)x.note=note;else delete x.note;if(!save())return render();delete vuKi.drafts.note;vuKi.eve=null;return vuGo('home');}
  if(a==='ki-redo'){const x=d.days[now];if(!x?.took)return;delete x.res;delete x.after;save();return render();}
  if(a==='ki-week'&&!c){const mon=vuKiWeekDue(d);if(!mon)return;d.weeks[mon]=1;if(!save())return render();return vuGo('grow-road');}
  if(!c)return;
  if(a==='ki-again'&&vuKiNo(iso,c)>=VU_KI_DAYS){start({dir:c.dir,obs:c.obs,when:c.when,then:c.then});if(save())return vuGo('home');return render();}
  if(a==='ki-dec'&&vuKi.week&&[0,1,2].includes(i)){vuKi.week.k=i;clear();return render();}
  if(a==='ki-week'){
    const mon=vuKiWeekDue(d);if(!mon||!vuKi.week)return;const o=vuKiObs(c),k=vuKi.week.k,p=vuKiEdited([{when:c.when,then:c.then},{when:c.when,then:o?.[4]||c.then},{when:o?.[5]||c.when,then:c.then}][k]);
    if(!p){vuKi.msg='Uzupełnij oba pola planu.';return render();}
    Object.assign(c,p);c.weeks[mon]=k+1;if(!save())return render();vuKi.week=null;clear();vuGo('home');vu.notice='Plan na ten tydzień gotowy.';return render();
  }
  if(a==='ki-letter'){const x=String(vuKi.drafts.letter||'').trim().slice(0,2000);if(!x){vuKi.msg='Najpierw napisz choć jedno zdanie.';return render();}if(c.letter)return;c.letter=x;if(save())delete vuKi.drafts.letter;return render();}
}
// Dwa powiadomienia dziennie i tylko wtedy, gdy jest na co odpowiadać. Treść kroku i samopoczucie nie trafiają na ekran blokady.
function vuKiAlerts(add,today){
  const d=vuKiData(),c=d.cur;if(!d.since||!vuRem().grow)return;
  // Po 10 dniach bez odpowiedzi milkniemy. Wracamy, gdy użytkownik sam zajrzy.
  const seen=Object.keys(d.days).filter(k=>k<=today&&vuKiParts(d.days[k])).sort().at(-1)||d.since,last=c&&c.start>seen?c.start:seen;
  for(let i=0;i<10;i++){const iso=vuTrAdd(today,i),x=d.days[iso]||{};if(c&&vuKiNo(iso,c)>=VU_KI_DAYS||iso>vuTrAdd(last,10))break;
    if(x.m==null)add('grow.am.'+iso,iso,7*60,'Jak się dziś czujesz?','Pół minuty i jeden krok dopasowany do dnia.',1);
    if(x.res==null)add('grow.pm.'+iso,iso,20*60+30,vuTrWd(iso)===6?'Jak poszło? I podsumowanie tygodnia':'Jak poszło?','Pół minuty i krąg zamknięty. Każda odpowiedź się liczy.',1);}
}
// Wpisywany tekst przetrwa odświeżenie widoku, np. po synchronizacji.
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('input',e=>{const k=e.target?.dataset?.ki;if(k)vuKi.drafts[k]=e.target.value;});
