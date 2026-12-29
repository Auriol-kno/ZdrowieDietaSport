'use strict';

const ZdsI18n = (() => {
  const storageKey = 'zds.language';
  const slot = /\uE000(\d+)\uE001/g;
  const tags = /(<(?:[^<>"']|"[^"]*"|'[^']*')*>)/g;
  const attributes = /\b(aria-label|alt|placeholder|title)="([^"]*)"/g;
  const spaces = /^(\s*)([\s\S]*?)(\s*)$/;
  let language = 'pl';
  let english, loading;
  let requested = 'pl';

  function preferred() {
    try { return localStorage.getItem(storageKey) === 'en' ? 'en' : 'pl'; }
    catch (e) { return 'pl'; }
  }

  async function set(lang) {
    requested = lang === 'en' ? 'en' : 'pl';
    if (requested === 'en' && !english) {
      loading ||= fetch('data/en.json').then((response) => {
        if (!response.ok) throw new Error('Could not load English.');
        return response.json();
      }).finally(() => { loading = null; });
      english = await loading;
    }
    if (requested !== lang) return;
    language = requested;
    document.documentElement.lang = language;
    try { localStorage.setItem(storageKey, language); } catch (e) { /* wybór w bieżącej sesji */ }
  }

  function t(s) {
    if (language === 'pl' || typeof s !== 'string') return s;
    const [, leading, key, trailing] = s.match(spaces);
    if (Object.hasOwn(english, key)) return leading + english[key] + trailing;
    for (const [re, fn] of patterns) { const m = re.exec(key); if (m) return leading + fn(...m.slice(1)) + trailing; }
    return s;
  }

  // Zdania z liczbą, godziną albo nazwą w środku. Części tłumaczymy osobno, a czego nie znamy, zostaje bez zmian.
  const n = (x, one, many) => `${x} ${Number(x) === 1 ? one : many}`;
  const low = (s) => { const x = t(s); return x[0].toLowerCase() + x.slice(1); };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const act = (s) => { const x = t(cap(s)); return x === cap(s) ? s : x.toLowerCase(); };
  const D = '(?:Codziennie|(?:Pn|Wt|Śr|Cz|Pt|So|Nd)(?:, (?:Pn|Wt|Śr|Cz|Pt|So|Nd))*)';
  const days = (s) => s.split(', ').map(t).join(', ');
  const fact = (s) => { const m = /^(\d+) (min ruchu|szklank\S+ wody|szklanek wody|posił\S+)$/.exec(s); if (m) return m[2][0] === 'm' ? `${m[1]} min of movement` : m[2][0] === 's' ? `${n(m[1], 'glass', 'glasses')} of water` : n(m[1], 'meal', 'meals'); const a = /^(.+) (\d+) min$/.exec(s); if (a) return `${act(a[1])} ${a[2]} min`; return /^sen /.test(s) ? 'sleep ' + s.slice(4) : t(s); };
  const patterns = [
    [/^Nowe dni do dodania: (\d+)\. Dni bez zmian, bo mają już wpisy: (\d+)\.$/, (a, b) => `New days to add: ${a}. Days left unchanged because they already have entries: ${b}.`],
    [/^Dodane dni: (\d+)\. Zapiszą się na koncie po połączeniu z internetem\.$/, (a) => `Days added: ${a}. They will be saved to your account once you are online.`],
    [/^Nie można wczytać pliku: (.+)$/, (a) => `Could not load the file: ${t(a)}`],
    [/^Nie udało się zapisać kopii: (.+)$/, (a) => `Could not save the copy: ${t(a)}`],
    [/^(\d+) min · (.+)$/, (a, b) => `${a} min · ${t(b)}`],
    [/^(.+) i in\. (.+)$/, (a, b) => `${a} et al. ${b.replace('(stanowisko poparte przez AAP)', '(endorsed by the AAP)')}`],
    [/^☀ (.+)$/, (a) => `☀ ${t(a)}`],
    [/^(\d+) z (\d+)$/, (a, b) => `${a} of ${b}`],
    [/^Jeśli (.+), to (.+)\.$/, (a, b) => `When ${t(a)}, ${t(b)}.`],
    [/^Jeszcze (\d+) do progu (\d+)\.$/, (a, b) => `${a} more to reach ${b}.`],
    [/^Jutro o (\d+:\d+)$/, (a) => `Tomorrow at ${a}`],
    [/^Jutro (\d+:\d+): (.+)$/, (a, b) => `Tomorrow ${a}: ${low(b)}`],
    [/^(\d+:\d+): (.+), (\d+) min$/, (a, b, c) => `${a}: ${low(b)}, ${c} min`],
    [/^(.+) · plan (\d+) min$/, (a, b) => `${t(a)} · plan ${b} min`],
    [/^(.+?)(,| ·) (\d+) min$/, (a, b, c) => `${t(a)}${b} ${c} min`],
    [/^(\d+:\d+) · (.+)$/, (a, b) => `${a} · ${t(b)}`],
    [/^Kamień milowy: (\d+) \S+ w serii\.$/, (a) => `Milestone: ${a} sessions in a row.`],
    [/^(\d+) sesj\S+ w serii\.$/, (a) => `${n(a, 'session', 'sessions')} in a row.`],
    [/^(\d+) sesj\S+$/, (a) => n(a, 'session', 'sessions')],
    [/^Seria: (\d+) sesj\S+\.(?: Do kolejnego progu brakuje (\d+)\.)?$/, (a, b) => `Streak: ${n(a, 'session', 'sessions')}.${b ? ` ${b} more to the next milestone.` : ''}`],
    [/^Przełożone na jutro, (.+)\.$/, (a) => `Moved to tomorrow, ${a}.`],
    [/^Usuń z planu: (.+)$/, (a) => `Remove from plan: ${t(a)}`],
    [/^Zmień godzinę, teraz (.+)$/, (a) => `Change the time, now ${a}`],
    [/^(W te dni o|Tego dnia o|O) (\d+:\d+)$/, (a, b) => `${{ 'W te dni o': 'On these days at', 'Tego dnia o': 'On that day at', O: 'At' }[a]} ${b}`],
    [new RegExp(`^(${D}) o (\\d+:\\d+)(?:: (.+), (\\d+) min\\.)?$`), (a, b, c, d) => `${days(a)} at ${b}${c ? `: ${act(c)}, ${d} min.` : ''}`],
    [/^Jednorazowo, (.+) o (\d+:\d+)\.$/, (a, b) => `One-off, ${a} at ${b}.`],
    [/^(Dziś|Jutro|Poniedziałek|Wtorek|Środa|Czwartek|Piątek|Sobota|Niedziela) (\d+:\d+)( · nadal możesz)?$/, (a, b, c) => `${t(a)} ${b}${c ? ' · still possible' : ''}`],
    [/^(.+?) (jutro|we? (?:poniedziałek|wtorek|środę|czwartek|piątek|sobotę|niedzielę))(?:, (?:za (\d+) dni|([^,]+)))?, o (\d+:\d+)\.$/, (a, b, c, d, e) => `${t(a)} ${t(b)}${c ? `, in ${c} days` : d ? `, ${d}` : ''}, at ${e}.`],
    [/^(\d+) (?:tydzień|tygodnie|tygodni) do startu$/, (a) => `${n(a, 'week', 'weeks')} to go`],
    [/^(\d+) (?:dzień|dni) do startu$/, (a) => `${n(a, 'day', 'days')} to go`],
    [/^Trwa: (.+)$/, (a) => `In progress: ${t(a)}`],
    [/^63 dni: udane (\d+), częściowo (\d+)$/, (a, b) => `63 days: ${a} good, ${b} partly`],
    [/^9 tygodni za Tobą\. Udane dni: (\d+)\.$/, (a) => `9 weeks behind you. Good days: ${a}.`],
    [/^List od Ciebie, (.+)$/, (a) => `A letter from you, ${a}`],
    [/^Otworzy się (.+)\.$/, (a) => `Opens on ${a}.`],
    [/^Napisz, po co to robisz i jak chcesz się czuć za 9 tygodni\. Otworzy się (.+)\.$/, (a) => `Write why you are doing this and how you want to feel in 9 weeks. It opens on ${a}.`],
    [/^Teraz trwa: (.+)\. Nowy start przeniesie go do historii\.$/, (a) => `In progress: ${t(a)}. A new start will move it to your history.`],
    [/^„(.+)” trafi do historii razem z wynikiem i listem\.$/, (a) => `“${t(a)}” will move to your history with its result and letter.`],
    [/^lepiej w (\d+) z (\d+)$/, (a, b) => `better in ${a} of ${b}`],
    [/^(.+): tydzień (\d+) z 9$/, (a, b) => `${t(a)}: week ${b} of 9`],
    [/^(Po nocach z co najmniej 7 godzinami snu|W dni z ruchem|W dni z celem na wodę) krok udał się w (\d+) z (\d+) dni, w pozostałe w (\d+) z (\d+)\. To jeden tydzień, więc obserwuj dalej\.$/, (a, b, c, d, e) => `${{ P: 'After nights with at least 7 hours of sleep', r: 'On active days', c: 'On days with the water goal reached' }[a[0] === 'P' ? 'P' : a[9]]} the step worked on ${b} of ${c} days, on other days on ${d} of ${e}. This is one week, so keep watching.`],
    [/^(udany dzień|udane dni|udanych dni) z (\d+)$/, (a, b) => `${t(a)} of ${b}`],
    [/^, od (.+)\. Udane dni: (\d+) z (\d+)\.$/, (a, b, c) => `, from ${a}. Good days: ${b} of ${c}.`],
    [/^Codziennie o (\S+)\. Jedno zdanie, bez ponaglania\.$/, (a) => `Every day at ${a}. One sentence, no pressure.`],
    [/^Kategoria: (.+)\. Zmień$/, (a) => `Category: ${a}. Change`],
    [/^Praktyka zapisana\. Program „(.+)”: (\d+) z (\d+)\.$/, (a, b, c) => `Practice saved. Programme “${a}”: ${b} of ${c}.`],
    [/^Program „(.+)” ukończony\.$/, (a) => `Programme “${a}” completed.`],
    [/^Wyniki: (\d+)( \(pokazuję pierwsze 80\))?$/, (a, b) => `Results: ${a}${b ? ' (showing the first 80)' : ''}`],
    [/^Kopia wczytana\. Nowe ulubione: (\d+), nowe refleksje: (\d+)\. Wcześniejsze dane zostały\.$/, (a, b) => `Backup loaded. New favourites: ${a}, new reflections: ${b}. Your earlier data is still here.`],
    [/^(\d+) z (\d+) praktyk$/, (a, b) => `${a} of ${b} practices`],
    [/^(.+), krok (\d+) z (\d+)$/, (a, b, c) => `${a}, step ${b} of ${c}`],
    [/^Za: (.+)$/, (a) => 'For: ' + a.split(', ').map(fact).join(', ')],
    [/^Nowy poziom: (\d+) z (\d+)$/, (a, b) => `New level: ${a} of ${b}`],
    [/^Poziom (\d+) z (\d+)$/, (a, b) => `Level ${a} of ${b}`],
    [/^Twój poziom: (\d+)$/, (a) => `Your level: ${a}`],
    [/^Do poziomu (.+)$/, (a) => `To level: ${t(a)}`],
    [/^W tym rytmie poziom (.+) będzie Twój około (.+)\.$/, (a, b) => `At this pace the level ${t(a)} will be yours around ${b}.`],
    [/^Żeby ten tydzień się liczył: (?:jeszcze (\d+) (?:dzień|dni) ruchu)?(?: i )?(?:(\d+) min)?\.$/, (a, b) => `For this week to count: ${[a ? n(a, 'more active day', 'more active days') : '', b ? `${b} min` : ''].filter(Boolean).join(' and ')}.`],
    [/^Ostatnie 4 tygodnie: (\d+) min, o (\d+) więcej niż poprzednie cztery\.$/, (a, b) => `Last 4 weeks: ${a} min, ${b} more than the previous four.`],
    [/^Ostatnie 4 tygodnie: (\d+) min, poprzednie: (\d+) min\. .+$/, (a, b) => `Last 4 weeks: ${a} min, previous: ${b} min. One extra walk a week changes the direction.`],
    [/^Tygodni z ruchem: (\d+) z (\d+)\. Każda kratka to tydzień\.$/, (a, b) => `Active weeks: ${a} of ${b}. Each square is one week.`],
    [/^Tygodnie z ruchem: (\d+) ze 104$/, (a) => `Active weeks: ${a} of 104`],
    [/^(\d+) (?:tydzień|tygodnie|tygodni), (\d+) (?:dzień|dni) ruchu(?: i (\d+) min)? w tygodniu$/, (a, b, c) => `${n(a, 'week', 'weeks')}, ${n(b, 'active day', 'active days')}${c ? ` and ${c} min` : ''} a week`],
    [/^(Start|Rytm|Regularność|Forma|Wytrzymałość|Konsekwencja|Mistrz rytmu|Rok w rytmie|Niezłomność|Legenda)\. (.+)$/, (a, b) => `${t(a)}. ${b[0] === 'P' ? 'First activity logged, the path is open.' : 'Not a coincidence, but your consistency.'}`],
    [/^(poniedziałek|wtorek|środa|czwartek|piątek|sobota|niedziela): (.+)$/, (a, b) => `${t(a)}: ${low(b)}`],
    [/^(.+): (\d+) z (\d+)$/, (a, b, c) => `${t(a)}: ${b} of ${c}`]
  ];

  // Dłuższa wypowiedź (głos, powiadomienie) może składać się z kilku osobnych tekstów.
  function say(s) {
    if (language === 'pl' || !s) return s;
    const whole = t(s); if (whole !== s) return whole;
    for (let i = s.length - 1; i > 0; i--) if (s[i] === ' ' && /[.?!]/.test(s[i - 1])) { const a = s.slice(0, i), x = t(a); if (x !== a) return x + ' ' + say(s.slice(i + 1)); }
    return s;
  }

  const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

  const plain = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp:'&', lt:'<', gt:'>', quot:'"', '#39':"'" }[k]));

  // Tłumaczymy wyłącznie statyczny szablon. Dane z profili, notatek i dziennika
  // trafiają do znaczników po tłumaczeniu i zachowują swój oryginalny język.
  function fragment(source) {
    if (language === 'pl') return source;
    const copy = (s) => s.split(slot).map((text, i) => {
      if (i % 2) return '\uE000' + text + '\uE001';
      const source = plain(text), translated = t(source);
      return translated === source ? text : escapeHtml(translated);
    }).join('');
    return source.split(tags).map((part, i) => i % 2
      ? part.replace(attributes, (_, attr, value) => attr + '="' + copy(value) + '"')
      : copy(part)).join('');
  }

  function html(strings, ...values) {
    if (language === 'pl') return strings.reduce((all, part, i) => all + part + (i < values.length ? values[i] : ''), '');
    const template = strings.reduce((all, part, i) => all + part + (i < values.length ? '\uE000' + i + '\uE001' : ''), '');
    return fragment(template).replace(slot, (_, i) => String(values[i]));
  }

  function message(strings, ...values) {
    return strings.reduce((all, part, index) => all + t(part) + (index < values.length ? values[index] : ''), '');
  }

  return { t, say, html, message, fragment, preferred, set, lang: () => language, locale: () => language === 'en' ? 'en-GB' : 'pl-PL' };
})();

if (typeof module !== 'undefined') module.exports = ZdsI18n;

function languageSwitch() {
  const language = ZdsI18n.lang();
  return `<div class="language-switch" role="group" aria-label="${ZdsI18n.t('Język aplikacji')}">
    <button type="button" data-action="language" data-lang="pl" lang="pl" aria-label="Polski" aria-pressed="${language === 'pl'}">PL</button>
    <button type="button" data-action="language" data-lang="en" lang="en" aria-label="English" aria-pressed="${language === 'en'}">EN</button>
  </div>`;
}
