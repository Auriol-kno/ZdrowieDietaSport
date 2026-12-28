#!/usr/bin/env python3
"""Zrzuty do karty App Store VitaUp (iPhone 6,9", 1290 x 2796 px).

Prawdziwy interfejs aplikacji z fikcyjnym profilem „Alex” (bez danych rodziny), w ramce z podpisem.
Uruchomienie: python3 tools/appstore-screenshots.py  (Python Playwright + Chrome/Chromium).
Zapis: fastlane/screenshots/pl i fastlane/screenshots/en-US.
"""
import base64, datetime, os, re, shutil, socket, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'fastlane' / 'screenshots'
W, H, SCALE = 430, 932, 3          # 1290 x 2796
APP_W, APP_H = 390, 844            # ekran aplikacji w ramce

SEED = r"""() => {
  const iso = back => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('sv-SE'); };
  const dishes = ZdsI18n.lang() === 'en' ? ['Apple porridge', 'Cheese sandwich', 'Baked cod with groats', 'Yoghurt with blueberries', 'Vegetable soup'] : ['Owsianka z jabłkiem', 'Kanapka z serem', 'Dorsz z pieca i kasza', 'Jogurt z borówkami', 'Zupa jarzynowa'];
  const sleep = { bed: '21:30', wake: '07:00', log: {} };
  for (let back = 0; back <= 9; back += 1) {
    const k = iso(back);
    sleep.log[k] = { bed: ['21:30','21:45','21:15','22:00','21:30','21:45','21:30'][back % 7], wake: back % 3 ? '07:00' : '06:45' };
    if (!back) continue;
    const slim = back === 2 || back === 6, meals = {};
    MEALS.forEach(([m], i) => { if (!slim || i < 3) meals[m] = { done: true, items: [{ name: dishes[i % dishes.length] }] }; });
    state.days[k + '|' + cur().id] = { meals, water: slim ? 5 : 8, activities: [{ name: back % 2 ? 'Judo' : (ZdsI18n.lang() === 'en' ? 'Cycling' : 'Rower'), min: slim ? 20 : 60, sportTime: '16:30' }] };
  }
  localStorage.setItem('vitaup.sleep.v1', JSON.stringify({ [String(cur().id)]: sleep }));
  const dzis = dayKey(), jutro = ZdsRecipes.dayAfter(dzis, 1);
  const plan = ZdsI18n.lang() === 'en'
    ? { sniadanie: 'Porridge with raspberries', ii: 'Apple and natural yoghurt', obiad: 'Chicken with rice and salad', przekaska: 'Carrot sticks with hummus', kolacja: 'Scrambled eggs with tomato' }
    : { sniadanie: 'Owsianka z malinami', ii: 'Jabłko i jogurt naturalny', obiad: 'Kurczak z ryżem i surówką', przekaska: 'Marchewki z hummusem', kolacja: 'Jajecznica z pomidorem' };
  for (const [m, name] of Object.entries(plan)) {
    state.plan[dzis + '|' + m] = [{ name }];
    if (m !== 'kolacja') state.plan[jutro + '|' + m] = [{ name }];
  }
  const t = day();
  t.water = 6; t.activities = [{ name: 'Judo', min: 45, sportTime: '17:00' }];
  MEALS.slice(0, 4).forEach(([m], i) => { t.meals[m] = { done: true, items: [{ name: dishes[i] }] }; });
  vuPersist(); render();
}"""

# (plik, ekran, motyw, PL nagłówek, PL podtytuł, EN nagłówek, EN podtytuł)
# Ekrany „own-…” to osobisty profil dorosłego (tools/sklep-dane.js). „own-home” to ekran Swift z symulatora (docs/sklep/rodzic-*.png).
SHOTS = [
  ('01_6.9_dzis', 'home', 'blush', 'Zdrowe nawyki\ndzień po dniu', 'Posiłki, ruch, woda i sen na jednym ekranie',
   'Healthy habits,\nday after day', 'All your daily habits on one screen'),
  ('02_6.9_rodzic', 'own-home', 'blush', 'Rodzic też ma\nswój dzień', 'Osobisty profil dorosłego w rodzinie',
   'Parents get\ntheir own day', 'A personal profile for every adult'),
  ('03_6.9_rozwoj', 'own-grow', 'blush', 'Jeden krok\ndopasowany do dnia', 'Powiedz, jak się czujesz, a resztę podpowiemy',
   'One step that\nfits your day', 'Say how you feel and get one small idea'),
  ('04_6.9_trening', 'own-train', 'blush', 'Plan treningów\ni głos trenera', 'Dotknij dnia, aby dodać aktywność',
   'Workout plan\nand voice coach', 'Tap a day to add an activity'),
  ('05_6.9_moneta', 'home-coin', 'blush', 'Zdobywaj monetę\nkażdego dnia', 'Seria dni i skarbonka motywują dziecko',
   'Earn a coin\nevery day', 'Streaks and a piggy bank keep kids going'),
  ('06_6.9_ruch', 'move', 'blush', 'Wybierz ruch\nna kole', 'Dodaj też własne aktywności',
   'Pick a sport\non the dial', 'Add your own activities too'),
  ('07_6.9_posilki', 'food', 'blush', 'Pięć posiłków\nw stałym rytmie', 'Dotknij plusa, aby dodać danie lub zdjęcie',
   'Five meals,\nsteady rhythm', 'Tap the plus to add a dish or a photo'),
  ('08_6.9_sen', 'sleep', 'blush', 'Ustaw swój\nrytm snu', 'Do tego ciekawostki i ćwiczenia na wieczór',
   'Set your\nsleep rhythm', 'With sleep facts and evening exercises'),
  ('09_6.9_poziomy', 'own-club', 'blush', '10 poziomów\nna dwa lata ruchu', 'Zdobytego poziomu nie tracisz',
   '10 levels for\ntwo active years', 'You never lose a level you have earned'),
  ('10_6.9_ciemny', 'home', 'sport', 'Jasny albo ciemny –\nTy wybierasz', 'Kolory pierścieni też są Twoje',
   'Light or dark –\nyour choice', 'Ring colours are yours to pick too'),
]

# Stała godzina na zrzutach (dzień zostaje dzisiejszy).
NOW = datetime.datetime.now().replace(hour=17, minute=30, second=0, microsecond=0)

FRAME = """<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}html,body{width:%dpx;height:%dpx;overflow:hidden}
body{font-family:-apple-system,"SF Pro Rounded","Segoe UI",system-ui,sans-serif;background:%s;color:%s;display:flex;flex-direction:column;align-items:center;position:relative}
body:before{content:"";position:absolute;width:520px;height:520px;border-radius:50%%;background:radial-gradient(circle,rgba(196,236,58,.55),rgba(196,236,58,0) 65%%);top:-210px;right:-210px}
header{position:relative;text-align:center;padding:46px 24px 0}
h1{font-size:36px;line-height:1.08;font-weight:850;letter-spacing:-.02em;white-space:pre-line}
h1 span{background:linear-gradient(transparent 62%%,#C4EC3A 62%%);padding:0 2px}
p{margin-top:12px;font-size:16px;font-weight:600;color:%s;line-height:1.3}
.dev{position:absolute;left:50%%;bottom:-150px;transform:translateX(-50%%);width:%dpx;padding:11px;border-radius:58px;background:#1C2128;box-shadow:0 30px 60px rgba(20,30,45,.35)}
.dev img{display:block;width:100%%;border-radius:47px}
</style></head><body><header><h1>%s</h1><p>%s</p></header><div class="dev"><img src="data:image/png;base64,%s"></div></body></html>"""


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def main():
    port = free_port()
    srv = subprocess.Popen(['node', 'tools/demo-server.js'], cwd=ROOT, env={**os.environ, 'PORT': str(port)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1.5)
        exe = os.environ.get('CHROMIUM') or shutil.which('google-chrome') or shutil.which('chromium')
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=exe, args=['--no-sandbox', '--lang=en-GB'], env={**os.environ, 'LANGUAGE': 'en_GB', 'LANG': 'en_GB.UTF-8'}) if exe else p.chromium.launch()
            def capture(lang):
                app = b.new_page(viewport={'width': APP_W, 'height': APP_H}, device_scale_factor=SCALE, locale='pl-PL' if lang == 'pl' else 'en-GB', timezone_id='Europe/Warsaw')
                app.clock.set_fixed_time(NOW)
                app.add_init_script(f"try{{localStorage.setItem('zds.language','{lang}')}}catch(e){{}}")
                app.goto(f'http://127.0.0.1:{port}/', wait_until='networkidle')
                app.locator('#vitaup-intro button[type=submit]:not([disabled])').wait_for()
                raw = {}
                app.locator('input[name=gender]').nth(1).check()
                app.locator('input[name=name]').fill('Alex')
                app.locator('#vitaup-intro button[type=submit]').click()
                app.locator('[data-action=vitaup-intro-start]').click()
                app.locator('.vu-rings').wait_for()
                app.evaluate(SEED)
                for name, target, theme, *_ in SHOTS:
                    if target.startswith('own-'): continue
                    app.evaluate("t=>{state.theme=t;vuPersist();}", theme)
                    if target == 'home-coin':
                        app.evaluate("vuGo('home')"); app.evaluate("window.scrollTo(0, document.querySelector('.vu-hero-coin').getBoundingClientRect().top + scrollY - 250)")
                    elif target == 'plan':
                        # Pole wyboru dnia zostawiamy w aplikacji, ale na zrzucie tylko rozprasza.
                        app.evaluate("vuGo('plan')"); app.evaluate("document.querySelector('.vu-plan-date')?.remove()")
                    elif target == 'timer':
                        app.evaluate("vuGo('timer')")
                        app.locator('[data-op=mode][data-k=interwaly]').click(); app.locator('[data-op=start]').click(); app.wait_for_timeout(13300); app.evaluate('window.scrollTo(0,0)')
                    else:
                        app.evaluate("t=>vuGo(t)", target)
                    app.wait_for_timeout(250)
                    raw[name] = app.screenshot(animations='disabled')
                app.close()
                # Osobisty profil dorosłego: osobna strona, ta sama wersja językowa.
                own = b.new_page(viewport={'width': APP_W, 'height': APP_H}, device_scale_factor=SCALE, locale='pl-PL' if lang == 'pl' else 'en-GB', timezone_id='Europe/Warsaw')
                own.clock.set_fixed_time(NOW)
                own.add_init_script(f"try{{localStorage.setItem('zds.language','{lang}')}}catch(e){{}}")
                own.goto(f'http://127.0.0.1:{port}/', wait_until='networkidle')
                own.wait_for_function('vitaup.ready')
                own.evaluate('(' + re.sub(r'^//.*\n', '', (ROOT / 'tools' / 'sklep-dane.js').read_text(encoding='utf-8')) + ')()')
                for name, target, *_ in SHOTS:
                    if not target.startswith('own-'): continue
                    if target == 'own-home':
                        raw[name] = (ROOT / 'docs' / 'sklep' / f'rodzic-{lang}.png').read_bytes(); continue
                    if target == 'own-grow': own.evaluate("const d=vuKiData();delete d.days[dayKey()];vuKiSave(d)")
                    own.evaluate("t=>vuGo(t)", target[4:]); own.wait_for_timeout(300)
                    raw[name] = own.screenshot(animations='disabled')
                own.close()
                return raw
            raws = {'pl': capture('pl'), 'en-US': capture('en')}
            frame = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=SCALE)
            for loc, idx in (('pl', 3), ('en-US', 5)):
                d = OUT / loc; d.mkdir(parents=True, exist_ok=True)
                for f in d.glob('*.png'): f.unlink()
                for shot in SHOTS:
                    name, theme = shot[0], shot[2]
                    dark = theme == 'sport'
                    title = shot[idx].replace('\n', '\n')
                    head = title.split('\n'); head[-1] = f'<span>{head[-1]}</span>'
                    html = FRAME % (W, H, '#14181D' if dark else '#E8ECF2', '#EEF2F6' if dark else '#1F2A37', '#A3AEBB' if dark else '#5F6B7A',
                                    APP_W, '\n'.join(head), shot[idx + 1], base64.b64encode(raws[loc][name]).decode())
                    if dark: html = html.replace('#C4EC3A 62%', '#5B8A00 62%')
                    frame.set_content(html); frame.wait_for_timeout(100)
                    frame.screenshot(path=str(d / f'{name}.png'))
            b.close()
        print(f'Zapisano {len(SHOTS)} zrzutów {W*SCALE} x {H*SCALE} dla pl i en-US w fastlane/screenshots.')
    finally:
        srv.terminate()


if __name__ == '__main__':
    sys.exit(main())
