'use strict';
// Ten adapter ładuje wyłącznie serwer próbny na loopback.
const VitaUpLocal = (window.VitaUpLocal = (() => {
  let pending = null;
  try {
    pending = JSON.parse(sessionStorage.getItem('vu.local.pending'));
  } catch {}
  function remember(op) {
    if (op) sessionStorage.setItem('vu.local.pending', JSON.stringify(op));
    else sessionStorage.removeItem('vu.local.pending');
    pending = op;
  }
  async function call(action, data = {}) {
    const response = await fetch('/local/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    return result;
  }
  Object.assign(ZdsSync, {
    enabled: () => true,
    init: async () => true,
    session: () => call('session'),
    vitaUpChildSession: async () => null,
    vitaUpConnectChild: async (code) => {
      await call('pair', { code });
      return 'local';
    },
    vitaUpReadChild: () => call('view', { panel: false }),
    vitaUpForgetChild: () => call('logout'),
    vitaUpParentPairing: (action, member) =>
      call(action === 'vitaup_issue_child_code' ? 'issue' : 'revoke', {
        member,
      }),
    signInPw: (email, password) => call('login', { email, password }),
    signOut: () => call('logout'),
    vitaUpRead: (panel) => call('view', { panel }),
  });
  function button(label, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = async () => {
      b.disabled = true;
      try {
        await fn();
      } catch (e) {
        window.alert(e.message);
      } finally {
        b.disabled = false;
      }
    };
    return b;
  }
  function decorate(view) {
    if (!vitaup.connected || vitaup.demo) return;
    const en = ZdsI18n.lang() === 'en';
    if (tab === 'dzis' && (parent || state.current === state.meId)) {
      const date = journalKey(),
        profile = state.current,
        epoch = state.epoch;
      view.querySelectorAll('.meal').forEach((el, i) => {
        const slot = MEALS[i][0],
          items = state.days[date + '|' + profile]?.meals?.[slot]?.items || [];
        function editor(item) {
          const value = window.prompt(
            en ? 'Meal entry' : 'Wpis posiłku',
            item?.name || '',
          );
          if (!value?.trim()) return;
          const op = {
            profile,
            date,
            epoch,
            meal: slot,
            name: value.trim(),
            item: item?.id || null,
            before: item?.name || null,
          };
          return send(op);
        }
        el.append(
          button(en ? 'Add meal entry' : 'Dodaj wpis posiłku', () => editor()),
        );
        for (const item of items)
          el.append(
            button((en ? 'Edit: ' : 'Edytuj: ') + item.name, () =>
              editor(item),
            ),
          );
      });
      const extra = (kind, name, amount) =>
        send({ profile, date, epoch, kind, name, amount });
      const water = view.querySelector('.gauge.water')?.closest('.widget');
      water?.append(
        button(en ? 'Add 250 ml water' : 'Dodaj 250 ml wody', () =>
          extra('water', '', 1),
        ),
      );
      for (const [selector, kind, label, unit] of [
        ['.card.drinks', 'drinks', en ? 'Add drink' : 'Dodaj napój', 'ml'],
        [
          '.card.sport',
          'activities',
          en ? 'Add activity' : 'Dodaj aktywność',
          'min',
        ],
      ])
        view.querySelector(selector)?.append(
          button(label, () => {
            const name = prompt(label);
            if (!name?.trim()) return;
            const amount = prompt(unit);
            if (amount === null) return;
            return extra(kind, name, Number(amount));
          }),
        );
      if (
        pending &&
        pending.owner === state.meId &&
        pending.profile === profile &&
        pending.date === date
      )
        view.prepend(
          button(en ? 'Retry entry' : 'Ponów zapis wpisu', () => send(pending)),
        );
    }
    if (tab === 'profile' && parent && canParent()) {
      const block = document.createElement('section');
      block.className = 'card';
      block.append(
        button(
          en ? 'Export journal backup' : 'Eksportuj kopię dziennika',
          async () => {
            const file = await call('backup'),
              url = URL.createObjectURL(
                new Blob([JSON.stringify(file)], { type: 'application/json' }),
              );
            const a = document.createElement('a');
            a.href = url;
            a.download = 'vitaup-journal.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          },
        ),
      );
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      input.setAttribute(
        'aria-label',
        en ? 'Journal backup file' : 'Plik kopii dziennika',
      );
      async function restore(file) {
        const preview = await call('preview', { file });
        if (
          !confirm(
            (en
              ? 'Restore application backup? Days'
              : 'Przywrócić kopię aplikacji? Dni') +
              ' (' +
              preview.existing +
              ' → ' +
              preview.incoming +
              ') · ' +
              (en ? 'Plan / recipes / pantry' : 'Plan / przepisy / spiżarnia') +
              ': ' +
              preview.sharedCounts.join(' / '),
          )
        )
          return;
        await call('restore', { file, preview });
        remember(null);
        await refresh();
      }
      block.append(
        button(
          en
            ? 'Save journal in local database'
            : 'Zapisz kopię dziennika w lokalnej bazie',
          async () => {
            await call('archive');
            await refresh();
          },
        ),
      );
      block.append(
        button(
          en ? 'Browse database copies' : 'Wybierz kopię z bazy',
          async () => {
            const list = document.createElement('div');
            const copies = await call('copies');
            for (const c of copies)
              list.append(
                button(c.created, async () =>
                  restore(await call('copy', { id: c.id })),
                ),
              );
            if (!copies.length)
              list.textContent = en ? 'No backups' : 'Brak kopii';
            block.append(list);
          },
        ),
      );
      block.append(
        input,
        button(
          en ? 'Preview journal restore' : 'Podgląd przywrócenia dziennika',
          async () => {
            if (!input.files.length) return;
            await restore(JSON.parse(await input.files[0].text()));
          },
        ),
        button(
          en ? 'Undo journal restore' : 'Cofnij przywrócenie dziennika',
          async () => {
            if (
              confirm(
                en
                  ? 'Restore the previous journal?'
                  : 'Przywrócić poprzedni dziennik?',
              )
            ) {
              await call('undo', { revision: state.revision });
              await refresh();
            }
          },
        ),
      );
      view.append(block);
    }
  }
  async function refresh() {
    await vitaupLoad(parent);
    render();
  }
  async function send(op) {
    if (pending && pending !== op) throw Error(tr('Ponów poprzedni zapis.'));
    op.request ||= crypto.randomUUID();
    op.owner = state.meId;
    remember(op);
    try {
      await call('edit', op);
      remember(null);
    } catch (e) {
      if (!(e instanceof TypeError)) remember(null);
      render();
      throw e;
    }
    await refresh();
  }
  return {
    decorate,
    clear() {
      remember(null);
    },
  };
})());
