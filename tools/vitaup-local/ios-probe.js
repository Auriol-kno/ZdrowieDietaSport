// Uruchamiany wyłącznie w jednorazowej kopii aplikacji symulatora.
(async () => {
  const wait = async (probe) => {
    for (let i = 0; i < 200; i++) {
      const value = probe();
      if (value) return value;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw Error('Timed out waiting for ' + probe);
  };
  try {
    await wait(() => document.querySelector('.mealname'));
    if (!sessionStorage.getItem('probe-saved')) {
      const add = await wait(() =>
        [...document.querySelectorAll('.meal button')].find(
          (b) => b.textContent === 'Dodaj wpis posiłku',
        ),
      );
      window.prompt = () => 'Simulator meal';
      add.click();
      await wait(() =>
        document
          .querySelector('.itemname')
          ?.textContent.includes('Simulator meal'),
      );
      sessionStorage.setItem('probe-saved', '1');
      location.reload();
      return;
    }
    await wait(() =>
      document
        .querySelector('.itemname')
        ?.textContent.includes('Simulator meal'),
    );
    if (/\d\s*kcal/i.test(document.querySelector('#view').innerText))
      throw Error('Visible energy outside parent panel');
    await fetch('/local/probe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passed: true, day: dayKey() + '|sample-child' }),
    });
  } catch (e) {
    await fetch('/local/probe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: e.message }),
    });
  }
})();
