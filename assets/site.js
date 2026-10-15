// FMA Gestión Humana · interacciones del sitio
(function () {
  // Mobile nav toggle
  var toggle = document.querySelector('.nav-toggle');
  var links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      links.classList.toggle('open');
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { links.classList.remove('open'); });
    });
  }

  // Reveal on scroll
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  // Contact form -> /api/contacto (Resend). Si falla, ofrece el mail directo.
  var form = document.getElementById('contact-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var note = document.getElementById('form-note');
      var btn = form.querySelector('button[type="submit"]');
      var data = {
        nombre: (form.nombre.value || '').trim(),
        email: (form.email.value || '').trim(),
        tipo: form.tipo ? form.tipo.value : '',
        mensaje: (form.mensaje.value || '').trim(),
        empresa_web: form.empresa_web ? form.empresa_web.value : ''
      };
      var show = function (msg, ok) {
        if (!note) return;
        note.textContent = msg;
        note.style.color = ok ? '' : '#c0392b';
        note.classList.remove('hidden');
      };
      if (!data.nombre || !data.email || !data.mensaje) { show('Completá tu nombre, email y mensaje.', false); return; }
      if (btn) btn.disabled = true;
      fetch('/api/contacto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok && j.ok, j: j }; }); })
        .then(function (r) {
          if (r.ok) {
            form.reset();
            show('¡Listo! Recibimos tu consulta y te respondemos dentro de las 48 hs hábiles.', true);
            if (window.fbq) window.fbq('track', 'Contact');
            if (window.va) window.va('event', { name: 'contacto_enviado' });
          } else {
            show((r.j && r.j.error) || 'No pudimos enviar tu consulta. Escribinos a fmagestionhumana@gmail.com.', false);
          }
        })
        .catch(function () { show('No pudimos enviar tu consulta. Escribinos a fmagestionhumana@gmail.com.', false); })
        .finally(function () { if (btn) btn.disabled = false; });
    });
  }
})();
