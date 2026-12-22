(() => {
  const N = window.NEGOCIO, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const min = h => { const [a, b] = h.split(':'); return a * 60 + +b; };
  const hora = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const dur = m => [m >= 60 && Math.floor(m / 60) + ' h', m % 60 && (m % 60) + ' min'].filter(Boolean).join(' ');

  // Hora de Palma, aunque el visitante esté en otro huso
  const ahora = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return { fecha: `${p.year}-${p.month}-${p.day}`, min: p.hour * 60 + +p.minute };
  };
  const mas = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const semana = f => new Date(f + 'T12:00:00Z').getUTCDay();
  const tramos = f => N.cerrado.includes(f) ? [] : N.horario[semana(f)] || [];
  const largo = f => `${DIAS[semana(f)]} ${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]}`;
  const cerca = (f, hoy) => f === hoy ? 'hoy' : f === mas(hoy, 1) ? 'mañana' : 'el ' + DIAS[semana(f)];

  function estado() {
    const a = ahora(), el = $('[data-estado]');
    $$('[data-dia]').forEach(tr => tr.classList.toggle('hoy', +tr.dataset.dia === semana(a.fecha)));
    const abierto = tramos(a.fecha).find(([i, f]) => a.min >= min(i) && a.min < min(f));
    if (abierto) { el.textContent = `Abierto ahora, hasta las ${abierto[1]}`; return; }
    for (let n = 0; n < 15; n++) {
      const f = mas(a.fecha, n), t = tramos(f).find(([i]) => n > 0 || min(i) > a.min);
      if (t) { el.textContent = `Cerrado ahora. Abrimos ${cerca(f, a.fecha)} a las ${t[0]}`; return; }
    }
    el.textContent = 'Cerrado estos días';
  }

  // Cita
  const form = $('[data-cita]'), cajaDias = $('[data-dias]'), cajaHoras = $('[data-horas]'), enviar = $('[data-enviar]');
  const sel = { dia: null, hora: null };
  const servicio = () => N.servicios.find(s => s.id === form.elements.servicio.value);
  const extras = () => $$('[name=extra]:checked', form).map(i => N.extras.find(x => x.id === i.value));
  const total = () => [servicio(), ...extras()].reduce((t, x) => ({ precio: t.precio + x.precio, min: t.min + x.min }), { precio: 0, min: 0 });

  // Solo horas en las que el servicio cabe antes del cierre; hoy, con una hora de margen
  function huecos(f) {
    const a = ahora(), d = total().min;
    return tramos(f).map(([i, fin]) => {
      const r = [];
      for (let m = min(i); m + d <= min(fin); m += 30) if (f !== a.fecha || m >= a.min + 60) r.push(m);
      return r;
    });
  }
  function opcion(clase, name, value, marcado, ...hijos) {
    const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
    l.className = clase; i.type = 'radio'; i.name = name; i.value = value; i.checked = marcado;
    s.append(...hijos); l.append(i, s); return l;
  }
  const et = (t, x) => { const n = document.createElement(t); n.textContent = x; return n; };

  function pintarDias() {
    const hoy = ahora().fecha, lista = [];
    for (let n = 0; n < 21 && lista.length < 6; n++) { const f = mas(hoy, n); if (huecos(f).flat().length) lista.push(f); }
    if (!lista.includes(sel.dia)) sel.dia = lista[0] || null;
    cajaDias.replaceChildren(...lista.map(f => {
      const v = opcion('dia', 'dia', f, f === sel.dia, et('span', f === hoy ? 'Hoy' : f === mas(hoy, 1) ? 'Mañana' : DIAS[semana(f)][0].toUpperCase() + DIAS[semana(f)].slice(1, 3)), et('b', +f.slice(8)));
      v.firstChild.setAttribute('aria-label', largo(f)); return v;
    }));
  }
  function pintarHoras() {
    if (!sel.dia) { cajaHoras.replaceChildren(et('p', 'No hay días abiertos próximos. Escríbenos y lo vemos.')); sel.hora = null; return; }
    const h = huecos(sel.dia), todas = h.flat();
    if (!todas.includes(sel.hora)) sel.hora = null;
    const grupos = [['Por la mañana', todas.filter(m => m < 840)], ['Por la tarde', todas.filter(m => m >= 840)]].filter(g => g[1].length);
    cajaHoras.replaceChildren(...grupos.map(([t, ms]) => {
      const d = document.createElement('div'); d.className = 'tramo';
      d.append(et('p', t), ...ms.map(m => opcion('hora', 'hora', m, m === sel.hora, hora(m)))); return d;
    }));
  }
  function mensaje() {
    const t = total(), nombre = form.elements.nombre.value.trim();
    return [`Hola${nombre ? ', soy ' + nombre : ''}. Quiero pedir cita en ${N.nombre}:`, [servicio(), ...extras()].map(x => '- ' + x.nombre).join('\n'),
      `${largo(sel.dia)}, a las ${hora(sel.hora)}`, `Total: ${t.precio} € (${dur(t.min)})`, '¿Os va bien?'].join('\n');
  }
  function resumen() {
    const s = servicio(), x = extras(), t = total(), listo = sel.dia && sel.hora !== null;
    $('[data-r-que]').textContent = [s, ...x].map(v => v.nombre).join(' + ');
    rodar($('[data-r-precio]'), t.precio);
    $('[data-r-min]').textContent = 'y unos ' + dur(t.min);
    $('[data-r-cuando]').textContent = listo ? `${largo(sel.dia)}, a las ${hora(sel.hora)}`.replace(/^./, c => c.toUpperCase()) : 'Te falta elegir la hora';
    $('[data-f-img]').src = `/lacapa/assets/v/${s.video}.jpg`;
    $('[data-f-que]').textContent = s.nombre + (x.length ? ` + ${x.length}` : '');
    $('[data-f-num]').textContent = `${t.precio} € · ${dur(t.min)}` + (listo ? ` · ${hora(sel.hora)}` : '');
    $('[data-f-ir]').textContent = listo ? 'Revisar cita' : 'Elegir hora';
    enviar.href = `https://wa.me/${N.telefono.replace(/\D/g, '')}` + (listo ? '?text=' + encodeURIComponent(mensaje()) : '');
    if (listo) $('.horas').classList.remove('falta');
  }
  // Contador rodillo: cada cifra rueda hasta su valor
  function rodar(el, n) {
    const v = String(n);
    if (!el.firstChild) el.append(Object.assign(et('span', ''), { className: 'oculto' }), Object.assign(et('span', ''), { className: 'odo' }), et('span', ' €'));
    const [leido, odo] = el.children; leido.textContent = v; odo.setAttribute('aria-hidden', 'true');
    while (odo.children.length > v.length) odo.firstChild.remove();
    while (odo.children.length < v.length) { const d = et('span', ''), t = et('i', ''); d.append(t); odo.prepend(d); }
    [...v].forEach((c, i) => { odo.children[i].firstChild.style.transform = `translateY(-${c}em)`; });
  }
  const ir = (el, foco) => { el.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' }); if (foco) foco.focus({ preventScroll: true }); };
  const pedirHora = () => { $('.horas').classList.add('falta'); ir($('.horas'), $('#titulo-horas')); };

  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('change', e => {
    const { name, value } = e.target;
    if (name === 'dia') sel.dia = value;
    if (name === 'hora') sel.hora = +value;
    if (name === 'servicio') cambiar();
    if (name === 'servicio' || name === 'extra') pintarDias();
    if (name !== 'hora' && name !== 'nombre') pintarHoras();
    resumen();
  });
  form.elements.nombre.addEventListener('input', resumen);
  enviar.addEventListener('click', e => { if (sel.hora === null) { e.preventDefault(); pedirHora(); } });
  $('[data-f-ir]').addEventListener('click', e => { e.preventDefault(); sel.hora === null ? ir($('.dias')) : ir($('.resumen'), enviar); });

  const copiar = $('[data-copiar]'); let vuelve;
  copiar.addEventListener('click', async () => {
    if (sel.hora === null) return pedirHora();
    let ok = true; try { await navigator.clipboard.writeText(mensaje()); } catch { ok = false; }
    copiar.classList.toggle('hecho', ok); copiar.lastElementChild.textContent = ok ? 'Mensaje copiado' : 'No se ha podido copiar';
    clearTimeout(vuelve); vuelve = setTimeout(() => { copiar.classList.remove('hecho'); copiar.lastElementChild.textContent = 'Copiar el mensaje'; }, 2200);
  });

  // La silla: el vídeo del servicio elegido
  const caja = $('[data-escena]');
  let cajaVisible = true, reloj;
  const telon = document.createElement('div'); telon.className = 'telon'; telon.setAttribute('aria-hidden', 'true');
  for (let k = 0; k < 14; k++) { const i = document.createElement('i'); i.style.setProperty('--k', k); telon.append(i); }
  caja.append(telon);
  // Telón: la capa cae sobre la silla y descubre el servicio nuevo
  function cambiar() {
    clearTimeout(reloj);
    if (quieto || !cajaVisible) return escena();
    telon.className = 'telon cae';
    reloj = setTimeout(() => { escena(); reloj = setTimeout(() => { telon.className = 'telon sube'; }, 90); }, 580);
  }
  function escena() {
    const s = servicio();
    $$('video', caja).forEach(v => {
      const activo = v.dataset.v === s.video; v.classList.toggle('ve', activo);
      if (activo && !quieto && cajaVisible && !document.hidden) v.play().catch(() => {}); else v.pause();
    });
    $('[data-escena-pie]').textContent = `${s.nombre}, ${s.precio} €`;
  }
  new IntersectionObserver(([x]) => { cajaVisible = x.isIntersecting; escena(); }).observe(caja);
  if (!quieto) {
    const o = new IntersectionObserver(l => l.forEach(x => x.isIntersecting ? x.target.play().catch(() => {}) : x.target.pause()), { rootMargin: '100px' });
    $$('[data-bucle]').forEach(v => o.observe(v));
  }

  // Entradas
  const oe = new IntersectionObserver(l => l.filter(x => x.isIntersecting).forEach((x, i) => { x.target.style.setProperty('--d', i * 80 + 'ms'); x.target.classList.add('dentro'); oe.unobserve(x.target); }), { rootMargin: '0px 0px -6% 0px' });
  $$('[data-entra]').forEach(el => oe.observe(el));

  // Barra del móvil: aparece al pasar la portada y se aparta cuando el resumen o el pie están a la vista
  const fija = $('[data-fija]'), vis = new Map();
  const of = new IntersectionObserver(l => { l.forEach(x => vis.set(x.target, x.isIntersecting)); fija.classList.toggle('ve', ![...vis.values()].some(Boolean)); }, { rootMargin: '-100px 0px 0px 0px' });
  [$('.portada'), $('.resumen'), $('#pie')].forEach(x => of.observe(x));

  if (N.demo && !N.telefono) $('[data-llamar]').addEventListener('click', e => {
    e.preventDefault(); $('[data-llamar-nota]').textContent = 'En tu web, este botón llama a tu teléfono.';
  });

  // El nombre del pie ocupa todo el ancho, sea corto o largo
  const pie = $('.pie-nombre'), ajustar = () => {
    pie.style.fontSize = '100px'; const r = document.createRange(); r.selectNodeContents(pie);
    pie.style.fontSize = Math.min(100 * pie.clientWidth * .985 / r.getBoundingClientRect().width, 420) + 'px';
  };
  document.fonts.ready.then(ajustar); addEventListener('resize', ajustar);

  const todo = () => { estado(); pintarDias(); pintarHoras(); resumen(); };
  todo(); escena();
  setInterval(estado, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) todo(); escena(); });
})();
