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
    return Object.hasOwn(english, key) ? leading + english[key] + trailing : s;
  }

  const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

  // Tłumaczymy wyłącznie statyczny szablon. Dane z profili, notatek i dziennika
  // trafiają do znaczników po tłumaczeniu i zachowują swój oryginalny język.
  function fragment(source) {
    if (language === 'pl') return source;
    const copy = (s) => s.split(slot).map((text, i) => {
      if (i % 2) return '\uE000' + text + '\uE001';
      const translated = t(text);
      return translated === text ? text : escapeHtml(translated);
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

  return { t, html, message, fragment, preferred, set, lang: () => language, locale: () => language === 'en' ? 'en-GB' : 'pl-PL' };
})();

if (typeof module !== 'undefined') module.exports = ZdsI18n;

function languageSwitch() {
  const language = ZdsI18n.lang();
  return `<div class="language-switch" role="group" aria-label="${ZdsI18n.t('Język aplikacji')}">
    <button type="button" data-action="language" data-lang="pl" lang="pl" aria-label="Polski" aria-pressed="${language === 'pl'}">PL</button>
    <button type="button" data-action="language" data-lang="en" lang="en" aria-label="English" aria-pressed="${language === 'en'}">EN</button>
  </div>`;
}
