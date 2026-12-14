(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer:fine)').matches;
  const ENDPOINT = '/api/leads';

  const digits = (v) => {
    let d = v.replace(/\D/g, '');
    if (d.startsWith('8')) d = '7' + d.slice(1);
    else if (d && !d.startsWith('7')) d = '7' + d;
    return d.slice(0, 11);
  };
  const pretty = (d) => {
    if (!d) return '';
    let s = '+7';
    if (d.length > 1) s += ' ' + d.slice(1, 4);
    if (d.length > 4) s += ' ' + d.slice(4, 7);
    if (d.length > 7) s += '-' + d.slice(7, 9);
    if (d.length > 9) s += '-' + d.slice(9, 11);
    return s;
  };
  const flash = (el) => {
    el.classList.remove('is-called');
    void el.offsetWidth;
    el.classList.add('is-called');
  };

  const bindLead = (form) => {
    const tel = $('input[type=tel]', form);
    const err = $('.lead__err', form);
    const fail = $('.lead__fail', form);
    const submit = $('button[type=submit]', form);
    const service = $('input[name=service]', form);

    tel.addEventListener('input', () => {
      tel.value = pretty(digits(tel.value));
      tel.removeAttribute('aria-invalid');
      err.textContent = '';
    });
    tel.addEventListener('focus', () => { if (!tel.value) tel.value = '+7 '; });
    tel.addEventListener('blur', () => { if (digits(tel.value).length <= 1) tel.value = ''; });

    $$('.chip', form).forEach((chip) => chip.addEventListener('click', () => {
      $$('.chip', form).forEach((c) => {
        c.classList.toggle('is-on', c === chip);
        c.setAttribute('aria-pressed', String(c === chip));
      });
      service.value = chip.dataset.value;
    }));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = digits(tel.value);
      if (d.length !== 11) {
        tel.setAttribute('aria-invalid', 'true');
        err.textContent = d.length <= 1 ? 'Впишите телефон: по нему перезвоним' : 'В номере не хватает цифр: нужно 11';
        tel.focus();
        return;
      }
      fail.hidden = true;
      submit.disabled = true;
      const label = submit.textContent;
      submit.textContent = 'Отправляем…';
      try {
        const r = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: pretty(d), name: '', service: service.value, company: $('input[name=company]', form).value }),
        });
        if (!r.ok) throw new Error('http ' + r.status);
        const j = await r.json();
        if (!j.ok) throw new Error('rejected');
        const done = document.createElement('div');
        done.className = 'lead__done';
        done.tabIndex = -1;
        const b = document.createElement('b');
        b.textContent = 'Заявка принята';
        const s = document.createElement('span');
        s.textContent = (form.dataset.done || 'Виктор перезвонит на {phone} и пришлёт планировки.').replace('{phone}', pretty(d));
        done.append(b, s);
        form.replaceChildren(done);
        form.classList.add('is-done');
        done.focus({ preventScroll: true });
      } catch (x) {
        fail.hidden = false;
        submit.disabled = false;
        submit.textContent = label;
      }
    });
    return tel;
  };

  const forms = new Map();
  $$('form.lead').forEach((f) => forms.set(f, bindLead(f)));

  const hero = $('#lead-hero');
  if (hero) {
    const open = $('[data-open]', hero);
    const row = $('.lead__row', hero);
    open.addEventListener('click', (e) => {
      e.preventDefault();
      open.hidden = true;
      row.hidden = false;
      hero.classList.add('is-open');
      forms.get(hero).focus();
    });
  }

  $$('[data-ask]').forEach((a) => a.addEventListener('click', (e) => {
    const form = $('#zayavka');
    if (!form || form.classList.contains('is-done')) return;
    e.preventDefault();
    const chip = $$('.chip', form).find((c) => c.dataset.value === a.dataset.kind);
    if (chip) chip.click();
    if (a.dataset.ask) $('input[name=service]', form).value = a.dataset.ask;
    form.scrollIntoView({ block: 'center' });
    flash(form);
    history.replaceState(null, '', '#zayavka');
    if (fine) forms.get(form).focus({ preventScroll: true });
  }));

  const plan = $('.plan');
  if (plan) {
    const show = (key) => {
      $$('.pl-room', plan).forEach((r) => r.classList.toggle('is-on', r.dataset.room === key));
      $$('.room', plan).forEach((f) => f.classList.toggle('is-on', f.dataset.room === key));
      $$('.rooms__b', plan).forEach((b) => {
        const on = b.dataset.room === key;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
        if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' });
      });
    };
    $$('.pl-room, .rooms__b', plan).forEach((el) => {
      el.addEventListener('click', () => show(el.dataset.room));
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        show(el.dataset.room);
      });
    });
  }

  const top = $('.top');
  const rig = $('.rig');
  const heroEl = $('#hero');
  const onScroll = () => {
    if (top) top.classList.toggle('is-stuck', scrollY > 24);
    if (rig && heroEl && !calm) {
      const span = Math.max(240, heroEl.offsetHeight * 0.42);
      rig.style.setProperty('--land', Math.min(1, Math.max(0, scrollY / span)).toFixed(3));
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const bar = $('#bar');
  if (bar && 'IntersectionObserver' in window) {
    const seen = new Map();
    const update = () => {
      const formOpen = [...seen.entries()].some(([k, v]) => k !== 'cta' && v);
      bar.classList.toggle('is-on', seen.get('cta') === false && scrollY > 200 && !formOpen);
    };
    const watch = (el, key, opts) => {
      if (!el) return;
      new IntersectionObserver((e) => { seen.set(key, e[0].isIntersecting); update(); }, opts).observe(el);
    };
    watch($('#hero-cta'), 'cta', { threshold: 0 });
    $$('form.lead').forEach((f, k) => { if (f !== hero) watch(f, 'form' + k, { threshold: 0.2 }); });
  }
})();
