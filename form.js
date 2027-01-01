(() => {
  const form = document.getElementById('form'), done = document.getElementById('done'), formError = document.getElementById('form-error');
  const section = document.getElementById('apply'), button = form.querySelector('.send'), crowd = section.querySelector('.crowd');
  const roleNames = { reel: 'Reel creator', face: 'Brand face and voice' };
  // Reused on retry, so the Sheet can ignore a repeat of the same application.
  const applicationId = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const inputs = () => [...form.querySelectorAll('.field :is(input, select, textarea):enabled')];

  // One outlined shape for each question. It fills in once the question is answered.
  const SHAPES = [['#FF5233', '<circle cx="20" cy="20" r="18"/>'], ['#3FA9F5', '<path d="M4 4h32v32H4z"/>'], ['#0C2B27', '<path d="M20 1l19 34H1z"/>'], ['#FF9DB8', '<path d="M13 1h14v12h12v14H27v12H13V27H1V13h12z"/>']];
  const gather = () => {
    const list = inputs();
    if (crowd.children.length !== list.length) crowd.innerHTML = list.map((_, i) => {
      const [colour, shape] = SHAPES[i % 4], angle = i * 2.39996, far = Math.sqrt(i + .3) * 13.4;
      return `<svg viewBox="0 0 40 40" style="--c:${colour};--x:${50 + Math.cos(angle) * far}%;--y:${50 + Math.sin(angle) * far}%">${shape}</svg>`;
    }).join('');
    list.forEach((input, i) => crowd.children[i].classList.toggle('on', !!input.value.trim() && input.validity.valid));
  };

  const setRole = (role) => {
    form.elements.role.value = role; section.dataset.role = role;
    form.querySelectorAll('.extra').forEach((group) => { group.hidden = group.disabled = group.dataset.role !== role; });
    gather();
  };

  const messageFor = (input) => {
    if (!input.value.trim()) return input.tagName === 'SELECT' ? 'Choose an option.' : 'Fill in this field.';
    if (input.type === 'email' && !input.validity.valid) return 'Enter an email address, such as name@example.com.';
    return input.validity.valid ? '' : input.dataset.error || 'Check this field.';
  };

  const validate = (input) => {
    const message = messageFor(input), field = input.closest('.field'), help = field.querySelector('small');
    let error = field.querySelector('.error');
    if (message && !error) {
      error = document.createElement('p');
      error.className = 'error'; error.id = `${input.id}-error`;
      field.append(error);
    }
    if (error && message) error.textContent = message;
    if (error && !message) error.remove();
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    const described = [help && help.id, message && `${input.id}-error`].filter(Boolean).join(' ');
    if (described) input.setAttribute('aria-describedby', described); else input.removeAttribute('aria-describedby');
    return !message;
  };

  const showFormError = (text) => { formError.textContent = text; formError.hidden = !text; };

  const send = async (data) => {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30000);
    try {
      // text/plain avoids a CORS preflight, which Apps Script cannot answer.
      const response = await fetch(window.SITE_CONFIG.sheetUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), signal: controller.signal });
      const result = await response.json();
      if (!result.ok) throw new Error(result.error || 'Not saved');
    } finally {
      clearTimeout(timer);
    }
  };

  form.addEventListener('change', (e) => { if (e.target.name === 'role') setRole(e.target.value); else gather(); });
  form.addEventListener('input', (e) => { gather(); if (e.target.getAttribute('aria-invalid')) validate(e.target); });
  document.querySelectorAll('[data-pick]').forEach((link) => link.addEventListener('click', () => setRole(link.dataset.pick)));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    showFormError('');
    const invalid = inputs().filter((input) => !validate(input));
    if (invalid.length) return invalid[0].focus();
    if (!window.SITE_CONFIG?.sheetUrl) return showFormError('Applications aren’t open yet, so this wasn’t sent. Please check back soon.');

    const data = { ...Object.fromEntries(new FormData(form)), applicationId };
    button.disabled = true; button.textContent = 'Sending…';
    try {
      await send(data);
      document.getElementById('done-name').textContent = data.name.trim();
      document.getElementById('done-role').textContent = roleNames[data.role];
      form.hidden = true; done.hidden = false;
      section.querySelector('.lead p').textContent = 'The group is complete.';
      done.focus({ preventScroll: true }); section.scrollIntoView();
      if (document.documentElement.classList.contains('motion')) [...crowd.children].forEach((s, i) => s.animate([{ transform: 'none' }, { transform: 'translateY(-34%) rotate(14deg)' }, { transform: 'none' }], { duration: 520, delay: 400 + i * 60, iterations: 2, easing: 'ease-in-out' }));
    } catch (error) {
      console.error(error);
      showFormError('We couldn’t confirm that your application was saved. Your answers are still here. Check your connection and send it again.');
    } finally {
      button.disabled = false; button.textContent = 'Send application';
    }
  });

  // ?role=face or ?role=reel opens the form with that role already chosen.
  const asked = new URLSearchParams(location.search).get('role');
  setRole(Object.hasOwn(roleNames, asked) ? asked : form.elements.role.value);
})();
