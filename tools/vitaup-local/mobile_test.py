"""Run from repo root with Playwright for Python and CHROMIUM executable."""
import os
import subprocess
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

server = subprocess.Popen(['node', 'tools/vitaup-local/server.js'], stdout=subprocess.PIPE, text=True)
try:
    accounts = dict(server.stdout.readline().strip().split() for _ in range(2))
    origin = server.stdout.readline().strip()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        def login(role, theme, english):
            page = browser.new_page(viewport={'width':390,'height':844}, color_scheme=theme, service_workers='block')
            page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
            page.goto(origin)
            if english:
                page.locator('[data-lang=en]').click()
                page.locator('html[lang=en]').wait_for()
            email=role+'@example.invalid'
            page.locator('[name=email]').fill(email)
            page.locator('[name=password]').fill(accounts[email])
            page.locator('#vitaup-login button').click()
            page.locator('.mealname').first.wait_for()
            return page
        child=login('child','dark',True)
        assert child.locator('.mealname strong').first.inner_text()=='Breakfast'
        child.locator('[data-tab=sprawdz]').click()
        child.locator('#ccat').select_option(index=1)
        assert child.locator('#cols .pill').count()>0
        child.locator('[data-tab=dzis]').click()
        child.once('dialog',lambda dialog:dialog.accept('Soup'))
        child.get_by_role('button',name='Add meal entry').first.click()
        child.get_by_role('button',name='Edit: Soup').wait_for()
        parent=login('parent','light',False)
        parent.get_by_role('button',name='Panel rodzica',exact=True).click()
        parent.locator('[data-ask="1"]').click()
        parent.locator('[data-action=vitaup-issue-qr]').click()
        code=parent.locator('.demo-invite strong').inner_text()
        paired=browser.new_page(viewport={'width':390,'height':844},service_workers='block')
        paired.goto(origin)
        paired.locator('[data-action=vitaup-show-pair]').click()
        paired.locator('#vitaup-pair input').fill(code)
        paired.locator('#vitaup-pair button').click()
        paired.get_by_role('button',name='Edytuj: Soup').wait_for()
        paired.once('dialog',lambda dialog:dialog.accept('Soup II'))
        paired.get_by_role('button',name='Edytuj: Soup').click()
        paired.get_by_role('button',name='Edytuj: Soup II').wait_for()
        parent.get_by_role('button',name='Eksportuj kopię dziennika').wait_for()
        with parent.expect_download() as downloaded:
            parent.get_by_role('button',name='Eksportuj kopię dziennika').click()
        child.reload()
        child.get_by_role('button',name='Edit: Soup II').wait_for()
        child.once('dialog',lambda dialog:dialog.accept('Fruit'))
        child.get_by_role('button',name='Add meal entry').first.click()
        child.get_by_role('button',name='Edit: Fruit').wait_for()
        parent.locator('input[type=file]').set_input_files(downloaded.value.path())
        parent.once('dialog',lambda dialog:dialog.accept())
        parent.get_by_role('button',name='Podgląd przywrócenia dziennika').click()
        parent.wait_for_load_state('networkidle')
        child.reload();child.get_by_role('button',name='Edit: Soup II').wait_for()
        assert child.get_by_role('button',name='Edit: Fruit').count()==0
        parent.once('dialog',lambda dialog:dialog.accept())
        parent.get_by_role('button',name='Cofnij przywrócenie dziennika').click()
        parent.wait_for_load_state('networkidle')
        child.reload();child.get_by_role('button',name='Edit: Fruit').wait_for()
        yesterday=(date.today()-timedelta(days=1)).isoformat()
        child.locator('[data-action=cal-peek]').click()
        pick=child.locator('[data-c=pick][data-day="'+yesterday+'"]')
        if not pick.count():child.locator('[data-c=prev]').click()
        pick.click()
        child.once('dialog',lambda dialog:dialog.accept('Yesterday'))
        child.get_by_role('button',name='Add meal entry').first.click()
        child.get_by_role('button',name='Edit: Yesterday').wait_for()
        def lose_response(route):
            route.fetch()
            route.abort()
        child.route('**/local/edit',lose_response)
        child.once('dialog',lambda dialog:dialog.accept())
        child.get_by_role('button',name='Add 250 ml water').click()
        child.get_by_role('button',name='Retry entry').wait_for()
        child.unroute('**/local/edit',lose_response)
        child.get_by_role('button',name='Retry entry').click()
        child.wait_for_load_state('networkidle')
        for action,value,quantity in [('Add drink','Tea','200'),('Add activity','Walk','15')]:
            values=iter([value,quantity])
            def respond(dialog):dialog.accept(next(values))
            child.on('dialog',respond)
            with child.expect_response(lambda r:r.url.endswith('/local/edit')) as response:
                child.get_by_role('button',name=action,exact=True).click()
            assert response.value.ok,response.value.text()
            child.get_by_text(value,exact=False).filter(visible=True).last.wait_for()
            child.wait_for_load_state('networkidle')
            child.remove_listener('dialog',respond)
        body=child.locator('#view').inner_text()
        assert 'Yesterday' in body and 'Tea' in body and 'Walk' in body and '0.25' in body, body
        assert 'kcal' not in child.locator('#view').aria_snapshot()
        parent.locator('[data-action=vitaup-revoke-phones]').click()
        parent.locator('[data-ask="1"]').click()
        parent.wait_for_load_state('networkidle')
        assert not paired.evaluate('async()=> (await fetch("/local/view",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"})).ok')
        print('PASS: child, paired fixture, parent, English filter, edit across sessions, restore and undo')
finally:
    server.terminate()
    server.wait()
