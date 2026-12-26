'use strict';

const vitaupPairing = { invite: null };

function vitaupPairingForm(status, disabled) {
  const native = window.Capacitor?.isNativePlatform?.();
  return iHtml`<section class="card demo-panel">${status}
    ${vitaup.deviceKey ? iHtml`<button type="button" data-action="vitaup-retry-pair"${disabled}>Odśwież połączenie telefonu</button>` : ''}
    ${native ? iHtml`<button type="button" data-action="vitaup-scan"${disabled}>Zeskanuj kod QR</button>` : ''}
    <form class="demo-form vitaup-pair-form" id="vitaup-pair">
      <label class="field">Kod od rodzica<input type="text" name="code" required maxlength="80" autocapitalize="characters" spellcheck="false" autocomplete="off"></label>
      <button type="submit"${disabled}>Połącz telefon</button>
    </form>
    <button type="button" class="ghost" data-action="vitaup-show-login"${disabled}>Wróć do logowania</button>
  </section>`;
}

function vitaupPairingCard() {
  const child = cur();
  if (child.role !== 'dziecko') return '';
  const invite = vitaupPairing.invite;
  return iHtml`<section class="card vitaup-pairing-card"><h2>Telefony dziecka</h2>
    <p class="muted">Na telefonie dziecka otwórz VitaUp i wybierz „Połącz telefon dziecka”.</p>
    <div class="chips">
      <button type="button" class="small" data-action="vitaup-issue-qr" data-id="${esc(child.id)}">Wygeneruj kod QR</button>
      <button type="button" class="small ghost" data-action="vitaup-revoke-phones" data-id="${esc(child.id)}">Odłącz telefony</button>
    </div>
    ${invite?.id === child.id ? iHtml`<div class="demo-invite" aria-live="polite">
      <img src="${invite.image}" width="200" height="200" alt="Kod QR telefonu dziecka">
      <strong>${esc(invite.code)}</strong><p class="muted">Kod jest jednorazowy i ważny przez 15 minut.</p>
    </div>` : ''}</section>`;
}

async function vitaupManagePairing(action, id) {
  if (vitaup.busy || vitaup.demo || !parent || !canParent() || !state.profiles.some((p) => p.id === id && p.role === 'dziecko')) return;
  vitaup.busy = true;
  vitaup.message = '';
  try {
    if (action === 'vitaup-revoke-phones') {
      if (!await askConfirm({ title: 'Odłączyć telefony dziecka?', text: 'Do ponownego połączenia będzie potrzebny nowy kod. Dziennik pozostanie na koncie rodziny.', yes: 'Odłącz' })) return;
      await ZdsSync.vitaUpParentPairing('vitaup_revoke_child_devices', id);
      if (vitaupPairing.invite?.id === id) vitaupPairing.invite = null;
      vitaup.message = 'Telefony dziecka zostały odłączone.';
      vitaup.notice = true;
    } else {
      const invite = await ZdsSync.vitaUpParentPairing('vitaup_issue_child_code', id);
      const code = VitaUpData.pairingCode(invite?.code);
      if (!code) throw new Error('Nie udało się wygenerować kodu. Spróbuj ponownie.');
      const qr = qrcode(0, 'M');
      qr.addData(`VITAUP:${code}`);
      qr.make();
      vitaupPairing.invite = { id, code: code.toUpperCase().match(/.{1,4}/g).join('-'), image: qr.createDataURL(6, 24) };
    }
  } catch (e) { vitaup.message = vitaupError(e); vitaup.notice = false; }
  finally {
    vitaup.busy = false;
    render();
    if (action === 'vitaup-issue-qr' && vitaupPairing.invite?.id === id) document.querySelector('.vitaup-pairing-card .demo-invite')?.scrollIntoView({ block: 'center' });
  }
}

async function vitaupConnectPhone(input, scan = false) {
  if (vitaup.busy || vitaup.connected || !ZdsSync.enabled()) return;
  vitaup.busy = true;
  vitaup.message = '';
  vitaup.notice = false;
  try {
    if (scan) {
      try {
        const answer = await window.Capacitor.Plugins.VitaUpScanner.scan({ title: tr('Zeskanuj kod QR'), cancel: tr('Anuluj') });
        if (!answer?.code) return;
        input = answer.code;
      } catch (e) {
        vitaup.message = 'Aparat jest niedostępny. Wpisz kod ręcznie.';
        return;
      }
    }
    const code = VitaUpData.pairingCode(input);
    if (!code) {
      vitaup.message = 'Kod wygasł, został użyty lub jest nieprawidłowy.';
      return;
    }
    vitaup.deviceKey = await ZdsSync.vitaUpConnectChild(code);
    await vitaupLoad(false);
  } catch (e) {
    if (e.code === 'VITAUP_DEVICE_INVALID') {
      await ZdsSync.vitaUpForgetChild().catch(() => {});
      vitaup.deviceKey = null;
    }
    vitaup.message = vitaupError(e);
  } finally { vitaup.busy = false; render(); }
}

async function vitaupRetryPhone() {
  if (!vitaup.deviceKey || vitaup.busy) return;
  vitaup.busy = true;
  vitaup.message = '';
  try { await vitaupLoad(false); }
  catch (e) {
    if (e.code === 'VITAUP_DEVICE_INVALID') {
      await ZdsSync.vitaUpForgetChild().catch(() => {});
      vitaup.deviceKey = null;
    }
    vitaup.message = vitaupError(e);
  } finally { vitaup.busy = false; render(); }
}
