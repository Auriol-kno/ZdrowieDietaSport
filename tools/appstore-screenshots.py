#!/usr/bin/env python3
"""Zrzuty do karty App Store VitaUp (iPhone 6,9", 1290 x 2796 px).

Prawdziwy interfejs aplikacji z fikcyjnym profilem „Alex” (bez danych rodziny), w ramce z podpisem.
Uruchomienie: python3 tools/appstore-screenshots.py  (Python Playwright + Chrome/Chromium).
Zapis: fastlane/screenshots/pl i fastlane/screenshots/en-US.
"""
import base64, os, shutil, socket, subprocess, sys, time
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
SHOTS = [
  ('1_6.9_dzis', 'home', 'blush', 'Zdrowe nawyki\ndzień po dniu', 'Posiłki, ruch, woda i sen w czterech pierścieniach',
   'Healthy habits,\nday after day', 'Meals, movement, water and sleep in four rings'),
  ('2_6.9_moneta', 'home-coin', 'blush', 'Zdobywaj monetę\nkażdego dnia', 'Seria dni i skarbonka widoczne od razu',
   'Earn a coin\nevery day', 'Your streak and piggy bank, always in sight'),
  ('3_6.9_licznik', 'timer', 'blush', 'Licznik\ntreningowy', 'Stoper, timer, interwały i powtórzenia',
   'Training\ntimer', 'Stopwatch, timer, intervals and reps'),
  ('4_6.9_sen', 'sleep', 'blush', 'Ustaw swój\nrytm snu', 'Zasypiam i wstaję – sen liczy się do Twojego dnia',
   'Set your\nsleep rhythm', 'Bedtime and wake-up count towards your day'),
  ('5_6.9_klub', 'club', 'blush', 'Skarbonka\ni odznaki', 'Motywacja bez wagi i liczenia kalorii',
   'Piggy bank\nand badges', 'Motivation without weighing or counting calories'),
  ('6_6.9_posilki', 'food', 'blush', 'Pięć posiłków\nw stałym rytmie', 'Plan dnia i potwierdzanie jednym dotknięciem',
   'Five meals,\nsteady rhythm', 'Daily plan, confirmed with one tap'),
  ('7_6.9_plan', 'plan', 'blush', 'Zaplanuj posiłki\nna dwa dni', 'Dania z bazy, propozycje dziecka, zgoda rodzica',
   'Plan meals\ntwo days ahead', 'Pick dishes, kids suggest, parents approve'),
  ('8_6.9_ciemny', 'home', 'sport', 'Jasny albo ciemny –\nTy wybierasz', 'Czytelnie w dzień i wieczorem',
   'Light or dark –\nyour choice', 'Easy to read day and night'),
]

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
        exe = shutil.which('google-chrome') or shutil.which('chromium')
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else p.chromium.launch()
            def capture(lang):
                app = b.new_page(viewport={'width': APP_W, 'height': APP_H}, device_scale_factor=SCALE, locale='pl-PL' if lang == 'pl' else 'en-GB', timezone_id='Europe/Warsaw')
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
                    frame.set_content(html); frame.wait_for_timeout(100)
                    frame.screenshot(path=str(d / f'{name}.png'))
            b.close()
        print(f'Zapisano {len(SHOTS)} zrzutów {W*SCALE} x {H*SCALE} dla pl i en-US w fastlane/screenshots.')
    finally:
        srv.terminate()


if __name__ == '__main__':
    sys.exit(main())
