// Fikcyjny profil dorosłego do zrzutów App Store. Uruchamiane w stronie przez tools/appstore-screenshots.py.
async () => {
  const en = ZdsI18n.lang() === 'en', T = (pl, e) => en ? e : pl;
  vitaupStartDemo(); vitaup.demo = false; window.ZDS_CONFIG.VITAUP_FAMILY_WRITE = true;
  state.fam = { ...state.fam, id: 'sklep', role: 'rodzic' }; state.theme = 'blush';
  setParent(true); vitaupSportReset(); state.current = state.meId;
  const me = state.profiles.find((p) => p.id === state.meId), kid = state.profiles.find((p) => p.role === 'dziecko');
  me.name = me.nick = T('Anna', 'Anna'); kid.name = kid.nick = 'Alex';
  const today = dayKey(), at = (n) => vuTrAdd(today, n), wd = vuTrWd(today);
  for (const k of Object.keys(state.days)) if (k.endsWith('|' + me.id)) delete state.days[k];
  const dish = en ? ['Porridge with raspberries', 'Natural yoghurt and an apple', 'Baked cod with groats', 'Carrots with hummus', 'Vegetable soup'] : ['Owsianka z malinami', 'Jogurt naturalny i jabłko', 'Dorsz z pieca i kasza', 'Marchewki z hummusem', 'Zupa jarzynowa'];
  const kinds = ['Siłownia', 'Rower', 'Bieganie', 'Spacer'];
  for (let n = 1; n < 190; n += 1) if (vuTrWd(at(-n)) % 2 === 0 || n % 9 === 0) state.days[at(-n) + '|' + me.id] = { meals: {}, water: 8, activities: [{ name: kinds[n % 4], min: 45 + n % 3 * 10, sportTime: '18:00' }] };
  const d = day(today, me.id); d.water = 6; d.activities = [{ name: 'Rower', min: 40, sportTime: '07:30' }];
  MEALS.slice(0, 4).forEach(([m], i) => { d.meals[m] = { done: true, items: [{ name: dish[i] }] }; });
  const sleep = vuSleepData(); for (let n = 0; n < 8; n += 1) sleep.log[at(-n)] = { bed: '22:45', wake: '06:30' };
  localStorage.setItem('vitaup.sleep.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('vitaup.sleep.v1') || '{}'), [String(me.id)]: { bed: '22:45', wake: '06:30', log: sleep.log } }));
  // Plan bez dzisiejszego dnia, żeby na pierwszym planie był dzień, a nie karta treningu.
  const days = [0, 2, 4, 6].map((x) => (wd + 1 + x) % 7).slice(0, 3).filter((x) => x !== wd).sort();
  vuTrSave({ ...vuTrData(), plan: [{ id: 's1', kind: 'Siłownia', days, time: '18:00', min: 60, from: at(-60) }, { id: 's2', kind: 'Bieganie', days: [(wd + 2) % 7], time: '07:00', min: 45, from: at(2), to: at(3), once: true }], goal: { name: T('Półmaraton', 'Half marathon'), date: at(75) } });
  const k = vuKiData(), N = VU_KI_NEED; k.since = at(-24); k.days = {};
  for (let n = 1; n < 24; n += 1) { const need = [1, 0, 1, 2, 3][n % 5]; k.days[at(-n)] = { m: [1, 0, 2, 3, 1, 0, 1][n % 7], n: need, took: true, res: n % 6 ? 2 : 1, step: N[need][4][0].replace('*', ''), after: need === 1 ? 1 : n % 2 }; }
  k.days[today] = { m: 1, n: 3, took: true, step: N[3][4][1] }; vuKiSave(k);
  localStorage.setItem(VU_LV_SEEN + me.id, '9');
  if (!vuMotDb) { vuMotLoad(); for (let i = 0; i < 40 && !vuMotDb; i += 1) await new Promise((r) => setTimeout(r, 100)); }
  vuGo('home');
}
