/* Organizador personal · almacenamiento local IndexedDB · sin servicios externos */
(() => {
  'use strict';

  const DB_NAME = 'organizador-personal-db';
  const DB_VERSION = 1; // Esquema IndexedDB compatible con v1; los datos se migran en memoria.
  const STORE = 'kv';
  const APP_KEY = 'app-state';
  const app = document.getElementById('app');
  const modal = document.getElementById('modal');
  const modalForm = document.getElementById('modal-form');
  const modalBody = document.getElementById('modal-body');
  const toastNode = document.getElementById('toast');
  const importInput = document.getElementById('import-file');

  const freshState = () => ({
    judo: [], workouts: [], workoutLogs: [], games: [], personalNotes: [], activeWorkout: null
  });
  let state = freshState();
  let db;
  let route = { page: 'home', id: null };
  let modalHandler = null;
  let toastTimer = null;
  const urlCache = new WeakMap();

  const ICONS = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8M8 10h8"/>',
    dumbbell: '<path d="m6.5 6.5 11 11M4 9l5-5M15 20l5-5M2.5 7.5l4-4M17.5 21.5l4-4M2 12l10 10M12 2l10 10"/>',
    gamepad: '<path d="M6 9h12a4 4 0 0 1 3.8 5l-1 3.4a2 2 0 0 1-3.2 1L14 16h-4l-3.6 2.4a2 2 0 0 1-3.2-1L2.2 14A4 4 0 0 1 6 9Z"/><path d="M7 12v4M5 14h4M16 13h.01M19 15h.01"/>',
    note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" transform="translate(-1 -1)"/>',
    shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="m15 18-6-6 6-6M9 12h12"/>',
    close: '<path d="m18 6-12 12M6 6l12 12"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6m4 4v7m6-7v7"/>',
    edit: '<path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 20h16"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4"/>',
    spark: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>'
  };
  function icon(name) { return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.note}</svg>`; }
  document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });

  function esc(value = '') {
    return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function id() { return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`); }
  function nowISO() { return new Date().toISOString(); }
  function dateLabel(date, options = {}) {
    if (!date) return 'Sin fecha';
    try { return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', ...options }).format(new Date(date)); }
    catch { return 'Sin fecha'; }
  }
  function dateTimeLabel(date) { return dateLabel(date, { hour: '2-digit', minute: '2-digit' }); }
  function countWords(text = '') { return String(text).trim() ? String(text).trim().split(/\s+/).length : 0; }
  function notify(message) {
    toastNode.textContent = message;
    toastNode.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastNode.classList.remove('show'), 2600);
  }
  function openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  function dbGet(key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function dbPut(key, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('No se pudo guardar'));
    });
  }
  async function saveState() {
    try { await dbPut(APP_KEY, state); return true; }
    catch (error) { console.error(error); notify('No se pudieron guardar los cambios. Comprueba el espacio disponible y vuelve a intentarlo.'); throw error; }
  }

  const JUDO_LABELS = {
    'Nage-waza':'Nage-waza · Técnicas de proyección',
    'Te-waza':'Te-waza · Técnicas de mano y brazo',
    'Koshi-waza':'Koshi-waza · Técnicas de cadera',
    'Ashi-waza':'Ashi-waza · Técnicas de pierna y pie',
    'Ma-sutemi-waza':'Ma-sutemi-waza · Sacrificios hacia atrás',
    'Yoko-sutemi-waza':'Yoko-sutemi-waza · Sacrificios laterales',
    'Katame-waza':'Katame-waza · Técnicas de control',
    'Osaekomi-waza':'Osaekomi-waza · Técnicas de inmovilización',
    'Shime-waza':'Shime-waza · Técnicas de estrangulación',
    'Kansetsu-waza':'Kansetsu-waza · Técnicas de luxación',
    'Atemi-waza':'Atemi-waza · Técnicas de golpeo', 'Otras':'Otras técnicas'
  };
  const judoLabel = value => JUDO_LABELS[value] || value || 'Sin categoría';
  function normalizeState(raw) {
    const next = { ...freshState(), ...(raw || {}) };
    next.judo = (next.judo || []).map(j => { const legacy = ['Osaekomi-waza','Shime-waza','Kansetsu-waza'].includes(j.category); const nage = ['Te-waza','Koshi-waza','Ashi-waza','Ma-sutemi-waza','Yoko-sutemi-waza'].includes(j.category); return legacy ? {...j, category:'Katame-waza', subcategory:j.category} : nage ? {...j, category:'Nage-waza', subcategory:j.category} : j; });
    next.workouts = (next.workouts || []).map(w => ({ ...w, exercises: (w.exercises || []).map(e => ({ id: e.id || id(), name: e.name || '', type: e.type || 'strength', trackingMode: e.trackingMode || 'simple' })) }));
    next.workoutLogs = (next.workoutLogs || []).map(log => ({ ...log, exercises: (log.exercises || []).map(e => ({ ...e, type: e.type || 'strength', trackingMode: e.trackingMode || 'simple', sets: e.sets || [] })) }));
    if (next.activeWorkout) next.activeWorkout.exercises = (next.activeWorkout.exercises || []).map(e => ({ ...e, type: e.type || 'strength', trackingMode: e.trackingMode || 'simple', sets: e.sets || [] }));
    return next;
  }
  function mediaURL(media) {
    if (!media || !media.blob) return '';
    if (!urlCache.has(media.blob)) urlCache.set(media.blob, URL.createObjectURL(media.blob));
    return urlCache.get(media.blob);
  }
  function mediaPreview(media, className = '') {
    if (!media || !media.blob) return '';
    const src = esc(mediaURL(media));
    if (media.type && media.type.startsWith('video/')) return `<video class="${className}" src="${src}" controls preload="metadata"></video>`;
    if (media.type && media.type.startsWith('image/')) return `<img class="${className}" src="${src}" alt="${esc(media.name || 'Imagen adjunta')}" loading="lazy">`;
    return `<div class="media-tile"><span>${icon('folder')} ${esc(media.name || 'Archivo')}</span></div>`;
  }
  function fileToMedia(file) {
    return { id: id(), name: file.name, type: file.type || 'application/octet-stream', blob: file };
  }
  function emptyState(iconName, title, description, buttonText = '', action = '') {
    return `<div class="empty-state"><div class="empty-icon">${icon(iconName)}</div><h3>${esc(title)}</h3><p>${esc(description)}</p>${buttonText ? `<button class="btn btn-primary" data-action="${esc(action)}">${icon('plus')}${esc(buttonText)}</button>` : ''}</div>`;
  }
  function heading(eyebrow, title, description, buttonText = '', action = '') {
    return `<div class="page-heading"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div>${buttonText ? `<button class="btn btn-primary" data-action="${esc(action)}">${icon('plus')}${esc(buttonText)}</button>` : ''}</div>`;
  }
  function updateNav() {
    document.querySelectorAll('[data-page]').forEach(button => {
      const active = button.dataset.page === route.page || (route.page === 'game-detail' && button.dataset.page === 'games') || (route.page === 'judo-detail' && button.dataset.page === 'judo') || (route.page === 'workout-run' && button.dataset.page === 'gym') || (route.page === 'settings' && button.classList.contains('nav-link'));
      button.classList.toggle('active', active);
    });
    const labels = { home: 'Tu espacio personal', judo: 'Biblioteca de judo', 'judo-detail': 'Biblioteca de judo', gym: 'Registro de entrenamiento', 'workout-run': 'Sesión en curso', games: 'Biblioteca de videojuegos', 'game-detail': 'Biblioteca de videojuegos', notes: 'Notas personales', settings: 'Datos y ajustes' };
    document.getElementById('topbar-context').textContent = labels[route.page] || 'Tu espacio personal';
  }
  function navigate(page, itemId = null) {
    route = { page, id: itemId };
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (app) app.focus({ preventScroll: true });
  }

  function render() {
    updateNav();
    switch (route.page) {
      case 'home': app.innerHTML = renderHome(); break;
      case 'judo': app.innerHTML = renderJudo(); break;
      case 'judo-detail': app.innerHTML = renderJudoDetail(route.id); break;
      case 'gym': app.innerHTML = renderGym(); break;
      case 'workout-run': app.innerHTML = renderWorkoutRun(); break;
      case 'games': app.innerHTML = renderGames(); break;
      case 'game-detail': app.innerHTML = renderGameDetail(route.id); break;
      case 'notes': app.innerHTML = renderPersonalNotes(); break;
      case 'settings': app.innerHTML = renderSettings(); break;
      default: app.innerHTML = renderHome();
    }
  }

  function renderHome() {
    const recentLogs = [...state.workoutLogs].sort((a,b) => new Date(b.performedAt) - new Date(a.performedAt)).slice(0,3);
    const totalTechniques = state.judo.length;
    const totalGames = state.games.length;
    const totalNotes = state.personalNotes.length + state.games.reduce((n,g) => n + (g.notes || []).length, 0);
    const totalSessions = state.workoutLogs.length;
    const greeting = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    return `
      <section class="welcome"><div><div class="eyebrow">${esc(greeting.toUpperCase())}</div><h1>Todo lo que quieres tener a mano, en un solo lugar.</h1><p>Tu espacio para aprender, entrenar, guardar ideas y llevar tus proyectos.</p><span class="welcome-tag">${icon('shield')} Privado · Guardado en este dispositivo</span></div></section>
      <section class="stats-grid">
        <div class="stat-card"><div class="stat-top"><span>Técnicas de judo</span><span class="stat-icon">${icon('book')}</span></div><div class="stat-number">${totalTechniques}</div><div class="stat-note">En tu biblioteca</div></div>
        <div class="stat-card"><div class="stat-top"><span>Entrenamientos</span><span class="stat-icon">${icon('dumbbell')}</span></div><div class="stat-number">${totalSessions}</div><div class="stat-note">Sesiones registradas</div></div>
        <div class="stat-card"><div class="stat-top"><span>Videojuegos</span><span class="stat-icon">${icon('gamepad')}</span></div><div class="stat-number">${totalGames}</div><div class="stat-note">En tu biblioteca</div></div>
        <div class="stat-card"><div class="stat-top"><span>Notas</span><span class="stat-icon">${icon('note')}</span></div><div class="stat-number">${totalNotes}</div><div class="stat-note">Personales y de juegos</div></div>
      </section>
      <div class="section-row"><h2>Tus espacios</h2><span class="pill gray">4 módulos</span></div>
      <section class="module-grid">
        <button class="module-card" data-page="judo"><span class="module-icon">${icon('book')}</span><span><strong>Biblioteca de judo</strong><small>Fichas de técnicas, explicaciones, fotos y vídeos.</small></span><span class="module-arrow">${icon('arrow')}</span></button>
        <button class="module-card" data-page="gym"><span class="module-icon">${icon('dumbbell')}</span><span><strong>Gimnasio</strong><small>Crea tus sesiones, marca ejercicios y registra pesos.</small></span><span class="module-arrow">${icon('arrow')}</span></button>
        <button class="module-card" data-page="games"><span class="module-icon">${icon('gamepad')}</span><span><strong>Videojuegos</strong><small>Guarda juegos y organiza notas con plantillas.</small></span><span class="module-arrow">${icon('arrow')}</span></button>
        <button class="module-card" data-page="notes"><span class="module-icon">${icon('note')}</span><span><strong>Notas personales</strong><small>Ideas y apuntes libres, sin estructura obligatoria.</small></span><span class="module-arrow">${icon('arrow')}</span></button>
      </section>
      <div class="section-row"><h2>Actividad reciente</h2><button class="text-link" data-page="gym">Abrir gimnasio</button></div>
      ${recentLogs.length ? `<section class="panel" style="padding:4px 17px">${recentLogs.map(log => `<div class="history-row"><div><strong>${esc(log.workoutName)}</strong><small>${dateTimeLabel(log.performedAt)}</small></div><span class="pill">${(log.exercises || []).filter(e => e.completed).length}/${(log.exercises || []).length} ejercicios</span></div>`).join('')}</section>` : `<div class="panel" style="padding:17px"><div class="detail-copy">Cuando completes tu primer entrenamiento, aparecerá aquí.</div></div>`}
    `;
  }

  function renderJudo() {
    const cats = ['Todas', 'Nage-waza', 'Katame-waza', 'Atemi-waza', 'Otras'];
    const selected = window.judoFilter || 'Todas';
    const items = state.judo.filter(item => (!window.judoSearch || `${item.name} ${item.japanese} ${item.category} ${item.subcategory}`.toLowerCase().includes(window.judoSearch)) && (selected === 'Todas' || item.category === selected));
    return `${heading('BIBLIOTECA PERSONAL', 'Biblioteca de judo', 'Reúne técnicas, explicaciones, fotografías y vídeos en fichas que puedes consultar cuando quieras.', 'Añadir técnica', 'add-judo')}
      <div class="collection-toolbar"><div class="search-wrap">${icon('search')}<input class="search-input" id="judo-search" placeholder="Buscar por nombre o categoría..." value="${esc(window.judoSearch || '')}"></div><select class="field-select" id="judo-filter" style="max-width:190px">${cats.map(c => `<option value="${esc(c)}" ${selected === c ? 'selected' : ''}>${esc(c === 'Todas' ? c : judoLabel(c))}</option>`).join('')}</select></div>
      <section class="collection-grid" id="judo-grid">${items.length ? items.map(item => renderJudoCard(item)).join('') : emptyState('book', state.judo.length ? 'No hay resultados' : 'Tu biblioteca empieza aquí', state.judo.length ? 'Prueba con otro término o cambia el filtro.' : 'Añade tu primera técnica y guarda su descripción, pasos, imágenes o vídeos.', state.judo.length ? '' : 'Añadir técnica', 'add-judo')}</section>`;
  }
  function renderJudoCard(item) {
    const firstImage = (item.attachments || []).find(m => m.type && m.type.startsWith('image/'));
    const cover = firstImage ? mediaPreview(firstImage) : `<div class="cover-placeholder">${icon('book')}<small>TÉCNICA DE JUDO</small></div>`;
    const mediaCount = (item.attachments || []).length;
    return `<article class="item-card"><div class="item-cover">${cover}</div><div class="item-content"><h3 class="item-title">${esc(item.name)}</h3><div class="item-subtitle">${esc([item.japanese, item.translation].filter(Boolean).join(' · ') || item.subcategory || 'Sin descripción breve')}</div><div class="item-meta"><span class="pill">${esc(judoLabel(item.category))}</span>${item.subcategory ? `<span class="pill gray">${esc(judoLabel(item.subcategory))}</span>` : ''}${mediaCount ? `<span class="pill gray">${mediaCount} archivo${mediaCount === 1 ? '' : 's'}</span>` : ''}</div><div class="card-actions"><button class="small-action" data-action="open-judo" data-id="${esc(item.id)}">Abrir ficha</button><button class="small-action" data-action="edit-judo" data-id="${esc(item.id)}">Editar</button></div></div></article>`;
  }
  function renderJudoDetail(itemId) {
    const item = state.judo.find(x => x.id === itemId);
    if (!item) return `${emptyState('book', 'Técnica no encontrada', 'Puede que se haya eliminado.', 'Volver', 'back-judo')}`;
    const attachments = item.attachments || [];
    const textPanel = (title, text, list = false) => text ? `<section class="detail-panel"><h3>${esc(title)}</h3><div class="${list ? 'detail-list' : 'detail-copy'}">${esc(text)}</div></section>` : '';
    return `<button class="back-link" data-action="back-judo">${icon('back')} Volver a la biblioteca</button><div class="page-heading"><div><div class="eyebrow">FICHA DE TÉCNICA</div><h1>${esc(item.name)}</h1><p>${esc([item.japanese, item.translation].filter(Boolean).join(' · '))}</p><div class="item-meta"><span class="pill">${esc(judoLabel(item.category))}</span>${item.subcategory ? `<span class="pill gray">${esc(judoLabel(item.subcategory))}</span>` : ''}</div></div><div class="detail-actions"><button class="btn btn-secondary" data-action="edit-judo" data-id="${esc(item.id)}">${icon('edit')} Editar</button><button class="btn btn-danger" data-action="delete-judo" data-id="${esc(item.id)}">${icon('trash')}</button></div></div>
      ${textPanel('Descripción', item.description)}${textPanel('Ejecución paso a paso', item.steps, true)}${textPanel('Errores habituales', item.errors)}${textPanel('Variaciones y combinaciones', item.variations)}${textPanel('Observaciones personales', item.notes)}
      <section class="detail-panel"><div class="section-row" style="margin:0 0 13px"><h3 style="margin:0">Fotos y vídeos</h3><span class="pill gray">${attachments.length} archivos</span></div>${attachments.length ? `<div class="media-grid">${attachments.map(m => `<div>${mediaPreview(m, 'media-tile')}<div class="media-name">${esc(m.name)}</div></div>`).join('')}</div>` : `<div class="detail-copy">Todavía no has adjuntado material multimedia.</div>`}</section>
      <div class="field-help">Creada ${dateLabel(item.createdAt)} · Última modificación ${dateLabel(item.updatedAt)}</div>`;
  }

  function exerciseSummary(e) {
    const typeLabels = { strength: 'Fuerza', cardio: 'Cardio', isometric: 'Isométrico', distance: 'Distancia', other: 'Otro' };
    return `${esc(e.name)} <span class="pill gray">${typeLabels[e.type || 'strength'] || 'Fuerza'}</span>`;
  }
  function formatDuration(seconds) {
    const n = Math.max(0, Number(seconds) || 0); const m = Math.floor(n / 60); const s = Math.round(n % 60);
    return `${m}:${String(s).padStart(2,'0')} min`;
  }
  function renderGym() {
    const workouts = state.workouts; const allCount = state.workoutLogs.length;
    const totalExercises = workouts.reduce((n,w)=>n+(w.exercises||[]).length,0);
    return `${heading('REGISTRO DE ENTRENAMIENTO', 'Gimnasio', 'Entrenamientos, ejercicios y evolución. Cada ejercicio utiliza el tipo de registro que le corresponde.', 'Crear entrenamiento', 'add-workout')}
      <div class="stats-grid"><div class="stat-card"><div class="stat-top"><span>Entrenamientos creados</span><span class="stat-icon">${icon('dumbbell')}</span></div><div class="stat-number">${workouts.length}</div><div class="stat-note">${totalExercises} ejercicios configurados</div></div><div class="stat-card"><div class="stat-top"><span>Sesiones completadas</span><span class="stat-icon">${icon('check')}</span></div><div class="stat-number">${allCount}</div><div class="stat-note">En total</div></div></div>
      ${state.activeWorkout ? `<div class="detail-panel" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><span class="pill orange">SESIÓN EN CURSO</span><h3 style="margin:9px 0 4px">${esc(state.activeWorkout.workoutName)}</h3><div class="item-subtitle">Puedes continuar donde lo dejaste.</div></div><button class="btn btn-primary" data-action="resume-workout">${icon('check')} Continuar sesión</button></div>` : ''}
      <div class="section-row"><h2>Mis entrenamientos</h2><span class="pill gray">${workouts.length} creados</span></div>
      ${workouts.length ? `<section class="collection-grid">${workouts.map(w => `<article class="item-card gym-card"><div class="gym-card-top"><div><h3 class="item-title">${esc(w.name)}</h3><div class="item-subtitle">${esc(w.description || 'Sin descripción')}</div></div><div class="gym-count"><strong>${w.timesCompleted || 0}</strong><small>VECES</small></div></div><div class="exercise-preview">${(w.exercises || []).slice(0,5).map(e => `• ${exerciseSummary(e)}`).join('<br>')}${(w.exercises || []).length > 5 ? `<br>+ ${(w.exercises || []).length - 5} más` : ''}<br>${(w.exercises || []).length} ejercicios</div><div class="card-actions"><button class="btn btn-primary" style="flex:1" data-action="start-workout" data-id="${esc(w.id)}">${icon('check')} Empezar</button><button class="small-action" data-action="edit-workout" data-id="${esc(w.id)}">Editar</button><button class="small-action" data-action="delete-workout" data-id="${esc(w.id)}" aria-label="Eliminar">${icon('trash')}</button></div></article>`).join('')}</section>` : emptyState('dumbbell', 'Crea tu primer entrenamiento', 'Define ejercicios de fuerza, cardio, isométricos o distancia y registra cada sesión.', 'Crear entrenamiento', 'add-workout')}
      <div class="section-row"><h2>Historial de sesiones</h2><span class="pill gray">${allCount} registradas</span></div>
      ${allCount ? `<section class="detail-panel">${[...state.workoutLogs].sort((a,b)=>new Date(b.performedAt)-new Date(a.performedAt)).slice(0,40).map(log => `<div class="history-row"><div><strong>${esc(log.workoutName)}</strong><small>${dateTimeLabel(log.performedAt)}</small><small>${(log.exercises || []).map(e => { if(e.type==='cardio'||e.type==='isometric') return `${esc(e.name)}: ${formatDuration(e.durationSeconds)}`; if(e.type==='distance') return `${esc(e.name)}: ${esc(e.distance||'—')} km${e.durationSeconds ? ` · ${formatDuration(e.durationSeconds)}` : ''}`; if(e.trackingMode==='series') return `${esc(e.name)}: ${(e.sets||[]).map(x=>`${esc(x.weight||'—')} kg × ${esc(x.reps||'—')}`).join(', ')}`; return `${esc(e.name)}: ${e.weight ? `${esc(e.weight)} kg × ${esc(e.reps||'—')}` : 'sin registro'}`; }).join(' · ')}</small></div><span class="pill">${(log.exercises || []).filter(e=>e.completed).length}/${(log.exercises || []).length}</span></div>`).join('')}</section>` : `<div class="detail-panel"><div class="detail-copy">Las sesiones que finalices aparecerán aquí con sus registros.</div></div>`}`;
  }
  function renderWorkoutRun() {
    const active = state.activeWorkout;
    if (!active) return `${emptyState('dumbbell', 'No hay una sesión en curso', 'Selecciona uno de tus entrenamientos para empezar.', 'Ir a mis entrenamientos', 'back-gym')}`;
    const checked = active.exercises.filter(e => e.completed).length; const total = active.exercises.length;
    return `<button class="back-link" data-action="back-gym">${icon('back')} Volver a entrenamientos</button><section class="run-header"><div class="eyebrow">SESIÓN EN CURSO</div><h1>${esc(active.workoutName)}</h1><p>Registra cada ejercicio según su modalidad y marca cuando lo hayas completado.</p><div class="progress-bar"><span style="width:${total ? checked/total*100 : 0}%"></span></div><div style="font-size:10px;color:#d4dfd5">${checked} de ${total} ejercicios completados</div></section>
      ${active.exercises.length ? active.exercises.map((e,i) => {
        let fields = '';
        if(e.type==='strength' && e.trackingMode==='series') {
          if(!e.sets?.length) e.sets=[{weight:'',reps:''},{weight:'',reps:''},{weight:'',reps:''}];
          fields = `<div class="exercise-record"><strong>Registro por series</strong>${e.sets.map((set,j)=>`<div class="set-row"><span>Serie ${j+1}</span><input type="number" min="0" step="0.25" placeholder="kg" value="${esc(set.weight||'')}" data-set-weight="${esc(e.id)}" data-set-index="${j}"><input type="number" min="0" step="1" placeholder="Reps" value="${esc(set.reps||'')}" data-set-reps="${esc(e.id)}" data-set-index="${j}"></div>`).join('')}<button type="button" class="small-action" data-action="add-set" data-id="${esc(e.id)}">+ Añadir serie</button></div>`;
        } else if(e.type==='strength') fields = `<div class="exercise-record"><strong>Registro simplificado</strong><div class="record-inputs"><label>Peso (kg)<input type="number" min="0" step="0.25" placeholder="0" value="${esc(e.weight||'')}" data-run-field="weight" data-run-id="${esc(e.id)}"></label><label>Repeticiones<input type="number" min="0" step="1" placeholder="0" value="${esc(e.reps||'')}" data-run-field="reps" data-run-id="${esc(e.id)}"></label></div></div>`;
        else if(e.type==='cardio'||e.type==='isometric') fields = `<div class="exercise-record"><strong>${e.type==='cardio'?'Tiempo de cardio':'Tiempo de mantenimiento'}</strong><label class="record-single">Duración (segundos)<input type="number" min="0" step="1" placeholder="Ej. 900" value="${esc(e.durationSeconds||'')}" data-run-field="durationSeconds" data-run-id="${esc(e.id)}"><small>Equivale a minutos y segundos; por ejemplo, 900 = 15:00.</small></label></div>`;
        else if(e.type==='distance') fields = `<div class="exercise-record"><strong>Distancia recorrida</strong><div class="record-inputs"><label>Distancia (km)<input type="number" min="0" step="0.01" placeholder="0" value="${esc(e.distance||'')}" data-run-field="distance" data-run-id="${esc(e.id)}"></label><label>Tiempo (segundos, opcional)<input type="number" min="0" step="1" placeholder="—" value="${esc(e.durationSeconds||'')}" data-run-field="durationSeconds" data-run-id="${esc(e.id)}"></label></div></div>`;
        else fields = `<div class="exercise-record"><label class="record-single">Registro libre<input type="text" placeholder="Anotación o resultado" value="${esc(e.value||'')}" data-run-field="value" data-run-id="${esc(e.id)}"></label></div>`;
        return `<div class="run-exercise-v2"><div class="run-exercise-head"><input type="checkbox" class="run-check" data-run-check="${esc(e.id)}" ${e.completed ? 'checked' : ''} aria-label="Marcar ${esc(e.name)} como completado"><div><div class="run-exercise-name">${esc(e.name)}</div><small>${({strength:'Fuerza',cardio:'Cardio',isometric:'Isométrico',distance:'Distancia',other:'Otro'})[e.type]||'Fuerza'} · ${e.completed?'Completado':'Pendiente'}</small></div></div>${fields}</div>`;
      }).join('') : `<div class="detail-panel">Este entrenamiento no tiene ejercicios. Puedes volver y editarlo para añadirlos.</div>`}
      <div class="settings-actions" style="margin-top:18px"><button class="btn btn-primary" data-action="finish-workout">${icon('check')} Finalizar y guardar sesión</button><button class="btn btn-ghost" data-action="cancel-workout">Cancelar sesión</button></div><p class="field-help">La sesión se guardará en el historial y actualizará el contador del entrenamiento.</p>`;
  }

  function renderGames() {
    const items = state.games.filter(g => !window.gamesSearch || `${g.title} ${g.platform}`.toLowerCase().includes(window.gamesSearch));
    return `${heading('COLECCIÓN PERSONAL', 'Videojuegos', 'Crea una ficha para cada juego y guarda dentro tus guías, ideas, listas y apuntes.', 'Añadir videojuego', 'add-game')}
      <div class="collection-toolbar"><div class="search-wrap">${icon('search')}<input class="search-input" id="games-search" placeholder="Buscar videojuego..." value="${esc(window.gamesSearch || '')}"></div></div>
      <section class="collection-grid" id="games-grid">${items.length ? items.map(g => renderGameCard(g)).join('') : emptyState('gamepad', state.games.length ? 'No hay resultados' : 'Tu biblioteca está vacía', state.games.length ? 'Prueba con otro nombre o plataforma.' : 'Añade un videojuego y empieza a crear notas dentro de su ficha.', state.games.length ? '' : 'Añadir videojuego', 'add-game')}</section>`;
  }
  function renderGameCard(game) {
    const notes = game.notes || [];
    const cover = game.cover ? mediaPreview(game.cover) : `<div class="cover-placeholder">${icon('gamepad')}<small>VIDEOJUEGO</small></div>`;
    return `<article class="item-card"><div class="item-cover">${cover}</div><div class="item-content"><h3 class="item-title">${esc(game.title)}</h3><div class="item-subtitle">${esc(game.platform || 'Plataforma no indicada')}</div><div class="item-meta"><span class="pill">${notes.length} nota${notes.length === 1 ? '' : 's'}</span></div><div class="card-actions"><button class="small-action" data-action="open-game" data-id="${esc(game.id)}">Abrir videojuego</button><button class="small-action" data-action="edit-game" data-id="${esc(game.id)}">Editar</button></div></div></article>`;
  }
  function renderGameDetail(gameId) {
    const game = state.games.find(g => g.id === gameId);
    if (!game) return emptyState('gamepad', 'Videojuego no encontrado', 'Puede que se haya eliminado.', 'Volver', 'back-games');
    const notes = [...(game.notes || [])].sort((a,b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
    const cover = game.cover ? `<div style="width:100%;max-width:250px;max-height:160px;overflow:hidden;border-radius:13px;margin:0 0 18px">${mediaPreview(game.cover, '')}</div>` : '';
    return `<button class="back-link" data-action="back-games">${icon('back')} Volver a videojuegos</button><div class="page-heading"><div><div class="eyebrow">FICHA DE VIDEOJUEGO</div><h1>${esc(game.title)}</h1><p>${esc(game.platform || 'Plataforma no indicada')} · ${notes.length} nota${notes.length === 1 ? '' : 's'}</p></div><div class="detail-actions"><button class="btn btn-secondary" data-action="edit-game" data-id="${esc(game.id)}">${icon('edit')} Editar</button><button class="btn btn-danger" data-action="delete-game" data-id="${esc(game.id)}">${icon('trash')}</button></div></div>
      ${cover}<div class="section-row"><h2>Notas del videojuego</h2><button class="btn btn-primary" data-action="add-game-note" data-id="${esc(game.id)}">${icon('plus')} Nueva nota</button></div>
      ${notes.length ? `<section class="collection-grid">${notes.map(note => `<article class="note-card"><button data-action="edit-game-note" data-id="${esc(note.id)}" data-game-id="${esc(game.id)}"><h3>${esc(note.title || 'Nota sin título')}</h3><div class="note-preview">${esc(notePreview(note))}</div></button><div class="note-card-footer"><span>${esc(note.templateLabel || 'Nota en blanco')} · ${dateLabel(note.updatedAt || note.createdAt)}</span><button class="text-link" data-action="delete-game-note" data-id="${esc(note.id)}" data-game-id="${esc(game.id)}">Eliminar</button></div></article>`).join('')}</section>` : `<div class="empty-state"><div class="empty-icon">${icon('note')}</div><h3>Todavía no hay notas</h3><p>Crea una nota en blanco o utiliza una plantilla para organizar información del juego.</p><button class="btn btn-primary" data-action="add-game-note" data-id="${esc(game.id)}">${icon('plus')} Crear primera nota</button></div>`}`;
  }
  function notePreview(note) {
    if (note.content) return note.content;
    return (note.sections || []).map(s => `${s.label}: ${s.text}`).filter(s => !s.endsWith(': ')).join('\n');
  }
  function renderPersonalNotes() {
    const items = [...state.personalNotes].sort((a,b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
    const filtered = items.filter(n => !window.notesSearch || `${n.title} ${n.content}`.toLowerCase().includes(window.notesSearch));
    return `${heading('ESPACIO LIBRE', 'Notas personales', 'Un lugar para ideas, pensamientos y cualquier cosa que quieras apuntar.', 'Nueva nota', 'add-personal-note')}
      <div class="collection-toolbar"><div class="search-wrap">${icon('search')}<input class="search-input" id="notes-search" placeholder="Buscar en tus notas..." value="${esc(window.notesSearch || '')}"></div></div>
      <section class="collection-grid" id="notes-grid">${filtered.length ? filtered.map(n => `<article class="note-card"><button data-action="edit-personal-note" data-id="${esc(n.id)}"><h3>${esc(n.title || 'Nota sin título')}</h3><div class="note-preview">${esc(n.content || '')}</div></button><div class="note-card-footer"><span>${dateLabel(n.updatedAt || n.createdAt)}</span><button class="text-link" data-action="delete-personal-note" data-id="${esc(n.id)}">Eliminar</button></div></article>`).join('') : emptyState('note', items.length ? 'No hay resultados' : 'Aún no has escrito ninguna nota', items.length ? 'Prueba con otras palabras.' : 'Crea una nota rápida y guárdala aquí.', items.length ? '' : 'Nueva nota', 'add-personal-note')}</section>`;
  }
  function renderSettings() {
    return `${heading('PRIVACIDAD Y MANTENIMIENTO', 'Datos y ajustes', 'Gestiona tus copias de seguridad y protege todo lo que has guardado.')}
      <section class="settings-grid">
        <div class="detail-panel settings-card"><h3>Copias de seguridad</h3><p>Exporta todos tus datos a un archivo JSON, incluidos los adjuntos de judo y las portadas. Guarda ese archivo en un lugar seguro y úsalo para recuperar tus datos o trasladarlos a otro dispositivo.</p><div class="settings-actions"><button class="btn btn-primary" data-action="export-backup">${icon('download')} Exportar copia</button><button class="btn btn-secondary" data-action="import-backup">${icon('upload')} Importar copia</button></div><div class="storage-note">${icon('info')} La importación sustituye los datos actuales por los de la copia. Exporta primero si quieres conservar ambos.</div></div>
        <div class="detail-panel settings-card"><h3>Almacenamiento y privacidad</h3><p>La información se guarda localmente en el almacenamiento de este navegador mediante IndexedDB. No se envía a ninguna cuenta ni servidor.</p><div class="storage-note">${icon('shield')} Para evitar perder información, exporta copias periódicamente. Borrar los datos del navegador o desinstalar el navegador puede eliminar los datos locales.</div></div>
        <div class="detail-panel settings-card"><h3>Qué incluye la copia</h3><p>Biblioteca de judo, fotos y vídeos adjuntos, entrenamientos, contador de sesiones, historial de fuerza, tiempos y distancias, videojuegos, portadas, notas de videojuegos y notas personales.</p></div>
        <div class="detail-panel settings-card"><h3>Acerca de esta aplicación</h3><p>Organizador personal · versión 2.0<br>Aplicación personal, sin inicio de sesión y preparada para funcionar sin conexión una vez instalada y cargada por primera vez. Las copias de seguridad v1 siguen siendo compatibles.</p></div>
      </section>`;
  }

  function showModal(title, body, handler, options = {}) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-eyebrow').textContent = options.eyebrow || 'NUEVO ELEMENTO';
    document.getElementById('modal-submit').textContent = options.submitText || 'Guardar';
    modalBody.innerHTML = body;
    modalHandler = handler;
    modal.showModal();
  }
  function closeModal() { modal.close(); modalHandler = null; modalBody.innerHTML = ''; }
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-cancel').addEventListener('click', closeModal);
  modalForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!modalHandler) return;
    const submit = document.getElementById('modal-submit');
    submit.disabled = true;
    try {
      const result = await modalHandler(new FormData(modalForm));
      if (result !== false) closeModal();
    } catch (error) { console.error(error); notify(error.message || 'No se pudo guardar.'); }
    finally { submit.disabled = false; }
  });

  function judoForm(item = null) {
    const attachments = item?.attachments || [];
    const existing = attachments.length ? `<div class="field-group"><label class="field-label">Archivos actuales</label>${attachments.map(m => `<label style="display:flex;align-items:center;gap:8px;font-size:10px;color:#66736a;margin:6px 0"><input type="checkbox" name="removeAttachment" value="${esc(m.id)}"> Quitar ${esc(m.name)}</label>`).join('')}</div>` : '';
    return `<div class="field-group"><label class="field-label">Nombre de la técnica *</label><input class="field-input" name="name" required maxlength="100" placeholder="Ej. O-soto-gari" value="${esc(item?.name || '')}"></div>
      <div class="field-row"><div class="field-group"><label class="field-label">Nombre japonés</label><input class="field-input" name="japanese" value="${esc(item?.japanese || '')}" placeholder="Ej. 大外刈"></div><div class="field-group"><label class="field-label">Traducción</label><input class="field-input" name="translation" value="${esc(item?.translation || '')}" placeholder="Gran siega exterior"></div></div>
      <div class="field-row"><div class="field-group"><label class="field-label">Familia</label><select class="field-select" name="category" id="judo-category"><option value="">Sin clasificar</option>${['Nage-waza','Katame-waza','Atemi-waza','Otras'].map(c => `<option value="${c}" ${item?.category === c ? 'selected' : ''}>${esc(judoLabel(c))}</option>`).join('')}</select></div><div class="field-group"><label class="field-label">Subcategoría</label><select class="field-select" name="subcategory" id="judo-subcategory"><option value="">Sin subcategoría</option>${(item?.category === 'Katame-waza' ? ['Osaekomi-waza','Shime-waza','Kansetsu-waza'] : item?.category === 'Nage-waza' ? ['Te-waza','Koshi-waza','Ashi-waza','Ma-sutemi-waza','Yoko-sutemi-waza'] : []).map(c => `<option value="${c}" ${item?.subcategory === c ? 'selected' : ''}>${esc(judoLabel(c))}</option>`).join('')}</select></div></div>
      <div class="field-group"><label class="field-label">Descripción</label><textarea class="field-textarea" name="description" placeholder="¿En qué consiste la técnica?">${esc(item?.description || '')}</textarea></div>
      <div class="field-group"><label class="field-label">Ejecución paso a paso</label><textarea class="field-textarea" name="steps" placeholder="1. ...&#10;2. ...">${esc(item?.steps || '')}</textarea></div>
      <div class="field-group"><label class="field-label">Errores habituales</label><textarea class="field-textarea" name="errors" placeholder="Puntos que conviene recordar...">${esc(item?.errors || '')}</textarea></div>
      <div class="field-group"><label class="field-label">Variaciones y combinaciones</label><textarea class="field-textarea" name="variations" placeholder="Variantes, enlaces y combinaciones...">${esc(item?.variations || '')}</textarea></div>
      <div class="field-group"><label class="field-label">Observaciones personales</label><textarea class="field-textarea" name="notes" placeholder="Tus propios apuntes...">${esc(item?.notes || '')}</textarea></div>
      ${existing}<div class="field-group"><label class="field-label">Añadir fotos o vídeos</label><input class="file-input" type="file" name="attachments" accept="image/*,video/*" multiple><div class="field-help">Puedes seleccionar varios archivos desde la galería o la cámara. Los vídeos grandes ocupan bastante espacio en el dispositivo.</div></div>`;
  }
  function openJudoModal(itemId = null) {
    const item = itemId ? state.judo.find(x => x.id === itemId) : null;
    showModal(item ? 'Editar técnica' : 'Añadir técnica', judoForm(item), async form => {
      const name = String(form.get('name') || '').trim();
      if (!name) { notify('Escribe el nombre de la técnica.'); return false; }
      const remove = new Set(form.getAll('removeAttachment'));
      const added = form.getAll('attachments').filter(f => f instanceof File && f.size > 0).map(fileToMedia);
      const base = item ? { ...item, attachments: [...(item.attachments || []).filter(m => !remove.has(m.id)), ...added] } : { id: id(), createdAt: nowISO(), attachments: added };
      Object.assign(base, { name, japanese: String(form.get('japanese') || '').trim(), translation: String(form.get('translation') || '').trim(), category: String(form.get('category') || ''), subcategory: String(form.get('subcategory') || '').trim(), description: String(form.get('description') || '').trim(), steps: String(form.get('steps') || '').trim(), errors: String(form.get('errors') || '').trim(), variations: String(form.get('variations') || '').trim(), notes: String(form.get('notes') || '').trim(), updatedAt: nowISO() });
      if (item) state.judo = state.judo.map(x => x.id === item.id ? base : x); else state.judo.unshift(base);
      await saveState(); render(); notify(item ? 'Técnica actualizada.' : 'Técnica añadida.');
    }, { eyebrow: 'BIBLIOTECA DE JUDO' });
    document.getElementById('judo-category')?.addEventListener('change', event => { const options = event.target.value === 'Katame-waza' ? ['Osaekomi-waza','Shime-waza','Kansetsu-waza'] : event.target.value === 'Nage-waza' ? ['Te-waza','Koshi-waza','Ashi-waza','Ma-sutemi-waza','Yoko-sutemi-waza'] : []; const sub = document.getElementById('judo-subcategory'); sub.innerHTML = `<option value="">Sin subcategoría</option>${options.map(c=>`<option value="${c}">${esc(judoLabel(c))}</option>`).join('')}`; });
  }

  function workoutForm(workout = null) {
    const exercises = workout?.exercises?.length ? workout.exercises : [{ name: '', type: 'strength', trackingMode: 'simple' }];
    const types = [['strength','Fuerza'],['cardio','Cardio'],['isometric','Isométrico'],['distance','Distancia'],['other','Otro']];
    const row = e => `<div class="exercise-config-row"><input class="field-input" name="exerciseName" maxlength="80" placeholder="Nombre del ejercicio" value="${esc(e.name||'')}"><select class="field-select" name="exerciseType" aria-label="Tipo de ejercicio">${types.map(([v,l])=>`<option value="${v}" ${(e.type||'strength')===v?'selected':''}>${l}</option>`).join('')}</select><select class="field-select" name="trackingMode" aria-label="Registro de fuerza" ${(e.type||'strength')!=='strength'?'disabled':''}><option value="simple" ${(e.trackingMode||'simple')==='simple'?'selected':''}>Fuerza simplificada</option><option value="series" ${e.trackingMode==='series'?'selected':''}>Fuerza por series</option></select><button type="button" class="small-action remove-exercise" aria-label="Quitar ejercicio">${icon('trash')}</button></div>`;
    return `<div class="field-group"><label class="field-label">Nombre del entrenamiento *</label><input class="field-input" name="workoutName" required maxlength="80" value="${esc(workout?.name||'')}" placeholder="Ej. Torso, Pierna, Full body..."></div><div class="field-group"><label class="field-label">Descripción (opcional)</label><input class="field-input" name="description" maxlength="180" value="${esc(workout?.description||'')}" placeholder="Notas sobre este entrenamiento"></div><div class="field-group"><label class="field-label">Ejercicios *</label><div id="exercise-input-list">${exercises.map(row).join('')}</div><button type="button" class="btn btn-secondary" id="add-exercise-input">${icon('plus')} Añadir ejercicio</button><div class="field-help">Fuerza: elige registro simplificado o por series. Cardio e isométricos registran tiempo; distancia permite registrar kilómetros y tiempo opcional. En ejercicios que no encajen, usa «Otro».</div></div>`;
  }
  function wireExerciseInputs() {
    const list = document.getElementById('exercise-input-list');
    document.getElementById('add-exercise-input')?.addEventListener('click', () => {
      const row = document.createElement('div'); row.className='exercise-config-row';
      row.innerHTML = `<input class="field-input" name="exerciseName" maxlength="80" placeholder="Nombre del ejercicio"><select class="field-select" name="exerciseType"><option value="strength">Fuerza</option><option value="cardio">Cardio</option><option value="isometric">Isométrico</option><option value="distance">Distancia</option><option value="other">Otro</option></select><select class="field-select" name="trackingMode" disabled><option value="simple">Fuerza simplificada</option><option value="series">Fuerza por series</option></select><button type="button" class="small-action remove-exercise" aria-label="Quitar ejercicio">${icon('trash')}</button>`;
      list.appendChild(row); row.querySelector('input').focus();
    });
    list?.addEventListener('click', event => { const remove=event.target.closest('.remove-exercise'); if(remove){const rows=list.querySelectorAll('.exercise-config-row');if(rows.length>1)remove.closest('.exercise-config-row').remove();else remove.closest('.exercise-config-row').querySelector('[name="exerciseName"]').value='';} });
    list?.addEventListener('change', event => { if(event.target.name==='exerciseType'){const row=event.target.closest('.exercise-config-row');const mode=row.querySelector('[name="trackingMode"]');mode.disabled=event.target.value!=='strength';} });
  }
  function openWorkoutModal(workoutId = null) {
    const workout = workoutId ? state.workouts.find(w => w.id === workoutId) : null;
    showModal(workout ? 'Editar entrenamiento' : 'Crear entrenamiento', workoutForm(workout), async form => {
      const name=String(form.get('workoutName')||'').trim();
      const rows=[...modalBody.querySelectorAll('.exercise-config-row')];
      const exercises=rows.map((r,i)=>({name:String(r.querySelector('[name="exerciseName"]').value||'').trim(),type:r.querySelector('[name="exerciseType"]').value,trackingMode:r.querySelector('[name="trackingMode"]').value || 'simple',id:workout?.exercises?.[i]?.id||id()})).filter(e=>e.name);
      if(!name){notify('Escribe un nombre para el entrenamiento.');return false;} if(!exercises.length){notify('Añade al menos un ejercicio.');return false;}
      const base=workout?{...workout}:{id:id(),createdAt:nowISO(),timesCompleted:0};
      Object.assign(base,{name,description:String(form.get('description')||'').trim(),exercises,updatedAt:nowISO()});
      if(workout)state.workouts=state.workouts.map(w=>w.id===workout.id?base:w);else state.workouts.unshift(base);
      await saveState(); render(); notify(workout?'Entrenamiento actualizado.':'Entrenamiento creado.');
    },{eyebrow:'GIMNASIO'}); wireExerciseInputs();
  }
  async function startWorkout(workoutId) {
    const workout=state.workouts.find(w=>w.id===workoutId);if(!workout)return;
    if(state.activeWorkout&&!confirm('Ya tienes una sesión en curso. ¿Quieres descartarla y empezar otra?'))return;
    state.activeWorkout={id:id(),workoutId,workoutName:workout.name,startedAt:nowISO(),exercises:workout.exercises.map(e=>({...e,completed:false,weight:'',reps:'',durationSeconds:'',distance:'',value:'',sets:e.type==='strength'&&e.trackingMode==='series'?[{weight:'',reps:''},{weight:'',reps:''},{weight:'',reps:''}]:[]}))};
    await saveState();navigate('workout-run');
  }
  async function finishWorkout() {
    const active=state.activeWorkout;if(!active)return;
    if(active.exercises.some(e=>!e.completed)&&!confirm('Hay ejercicios sin marcar como completados. ¿Guardar la sesión igualmente?'))return;
    const log={id:id(),workoutId:active.workoutId,workoutName:active.workoutName,performedAt:nowISO(),exercises:active.exercises.map(e=>({...e,weight:String(e.weight||'').trim(),reps:String(e.reps||'').trim(),sets:(e.sets||[]).map(x=>({...x}))}))};
    state.workoutLogs.unshift(log);const workout=state.workouts.find(w=>w.id===active.workoutId);if(workout)workout.timesCompleted=(workout.timesCompleted||0)+1;state.activeWorkout=null;
    await saveState();navigate('gym');notify('Sesión guardada. Contador actualizado.');
  }

  function gameForm(game = null) {
    return `<div class="field-group"><label class="field-label">Nombre del videojuego *</label><input class="field-input" name="title" required maxlength="100" value="${esc(game?.title || '')}" placeholder="Ej. Dark Souls III"></div><div class="field-group"><label class="field-label">Plataforma</label><input class="field-input" name="platform" maxlength="80" value="${esc(game?.platform || '')}" placeholder="Ej. PC, PlayStation, Nintendo Switch..."></div><div class="field-group"><label class="field-label">Portada (opcional)</label><input class="file-input" name="cover" type="file" accept="image/*"><div class="field-help">Puedes seleccionar una imagen de tu galería. No es necesario añadir portada.</div>${game?.cover ? `<label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:10px"><input type="checkbox" name="removeCover" value="yes"> Quitar portada actual</label>` : ''}</div>`;
  }
  function openGameModal(gameId = null) {
    const game = gameId ? state.games.find(g => g.id === gameId) : null;
    showModal(game ? 'Editar videojuego' : 'Añadir videojuego', gameForm(game), async form => {
      const title = String(form.get('title') || '').trim(); if (!title) { notify('Escribe el nombre del videojuego.'); return false; }
      const coverFile = form.get('cover');
      let cover = game?.cover || null;
      if (form.get('removeCover') === 'yes') cover = null;
      if (coverFile instanceof File && coverFile.size) cover = fileToMedia(coverFile);
      const base = game ? { ...game } : { id: id(), notes: [], createdAt: nowISO() };
      Object.assign(base, { title, platform: String(form.get('platform') || '').trim(), cover, updatedAt: nowISO() });
      if (game) state.games = state.games.map(g => g.id === game.id ? base : g); else state.games.unshift(base);
      await saveState(); render(); notify(game ? 'Videojuego actualizado.' : 'Videojuego añadido.');
    }, { eyebrow: 'BIBLIOTECA DE VIDEOJUEGOS' });
  }
  const TEMPLATES = {
    guide: { label: 'Guía', description: 'Para documentar una zona, jefe, misión o recorrido.', fields: ['Objetivo','Preparación / requisitos','Pasos','Consejos'] },
    collectibles: { label: 'Coleccionables', description: 'Para llevar una lista de objetos, secretos o elementos por encontrar.', fields: ['Lista de elementos','Dónde encontrarlos','Pendientes'] },
    missions: { label: 'Misiones', description: 'Para registrar objetivos, decisiones y recompensas.', fields: ['Objetivo','Requisitos','Pasos / decisiones','Recompensas','Estado'] },
    technical: { label: 'Información técnica y mods', description: 'Para guardar configuraciones, modificaciones y soluciones.', fields: ['Versión / plataforma','Modificaciones o ajustes','Instalación / configuración','Problemas y soluciones'] },
    analysis: { label: 'Análisis', description: 'Para estudiar personajes, armas, habilidades o equipamiento.', fields: ['Elemento analizado','Características','Ventajas y desventajas','Observaciones'] }
  };
  function gameNoteForm(note = null) {
    const template = note?.template || 'blank';
    return `<div class="field-group"><label class="field-label">Tipo de nota</label><select class="field-select" name="template" id="note-template"><option value="blank" ${template === 'blank' ? 'selected' : ''}>Nota en blanco</option>${Object.entries(TEMPLATES).map(([key,t]) => `<option value="${key}" ${template === key ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select><div id="template-description" class="template-preview">${template === 'blank' ? '<strong>Nota libre</strong><small>Un título y un espacio vacío para escribir lo que quieras.</small>' : `<strong>${esc(TEMPLATES[template]?.label || '')}</strong><small>${esc(TEMPLATES[template]?.description || '')}</small>`}</div></div><div class="field-group"><label class="field-label">Título de la nota</label><input class="field-input" name="noteTitle" maxlength="120" value="${esc(note?.title || '')}" placeholder="Ej. Ruta para conseguir el objeto"></div><div id="note-template-fields">${renderTemplateFields(template, note)}</div>`;
  }
  function renderTemplateFields(template, note = null) {
    if (template === 'blank') return `<div class="field-group"><label class="field-label">Contenido</label><textarea class="field-textarea" name="content" style="min-height:180px" placeholder="Escribe aquí tus apuntes...">${esc(note?.content || '')}</textarea></div>`;
    const fields = TEMPLATES[template]?.fields || [];
    return `<div class="template-fields">${fields.map((field,i) => `<div class="field-group"><label class="field-label">${esc(field)}</label><textarea class="field-textarea" name="section_${i}" placeholder="${esc(field)}...">${esc(note?.sections?.[i]?.text || '')}</textarea></div>`).join('')}</div>`;
  }
  function wireGameNoteTemplate(note = null) {
    const select = document.getElementById('note-template');
    select?.addEventListener('change', () => {
      const template = select.value;
      const desc = document.getElementById('template-description');
      desc.innerHTML = template === 'blank' ? '<strong>Nota libre</strong><small>Un título y un espacio vacío para escribir lo que quieras.</small>' : `<strong>${esc(TEMPLATES[template].label)}</strong><small>${esc(TEMPLATES[template].description)}</small>`;
      document.getElementById('note-template-fields').innerHTML = renderTemplateFields(template, null);
    });
  }
  function openGameNoteModal(gameId, noteId = null) {
    const game = state.games.find(g => g.id === gameId); if (!game) return;
    const note = noteId ? (game.notes || []).find(n => n.id === noteId) : null;
    showModal(note ? 'Editar nota' : 'Nueva nota', gameNoteForm(note), async form => {
      const template = String(form.get('template') || 'blank');
      const base = note ? { ...note } : { id: id(), createdAt: nowISO() };
      const sections = template === 'blank' ? [] : (TEMPLATES[template]?.fields || []).map((label,i) => ({ label, text: String(form.get(`section_${i}`) || '').trim() }));
      Object.assign(base, { title: String(form.get('noteTitle') || '').trim(), template, templateLabel: template === 'blank' ? 'Nota en blanco' : TEMPLATES[template].label, content: template === 'blank' ? String(form.get('content') || '').trim() : '', sections, updatedAt: nowISO() });
      game.notes = game.notes || [];
      if (note) game.notes = game.notes.map(n => n.id === note.id ? base : n); else game.notes.unshift(base);
      await saveState(); render(); notify(note ? 'Nota actualizada.' : 'Nota creada.');
    }, { eyebrow: game.title, submitText: 'Guardar nota' });
    wireGameNoteTemplate(note);
  }

  function personalNoteForm(note = null) {
    return `<div class="field-group"><label class="field-label">Título (opcional)</label><input class="field-input" name="title" maxlength="120" value="${esc(note?.title || '')}" placeholder="Ponle un título si te ayuda a encontrarla"></div><div class="field-group"><label class="field-label">Contenido</label><textarea class="field-textarea" name="content" required style="min-height:230px" placeholder="Escribe lo que estás pensando...">${esc(note?.content || '')}</textarea></div>`;
  }
  function openPersonalNoteModal(noteId = null) {
    const note = noteId ? state.personalNotes.find(n => n.id === noteId) : null;
    showModal(note ? 'Editar nota' : 'Nueva nota personal', personalNoteForm(note), async form => {
      const content = String(form.get('content') || '').trim(); if (!content) { notify('Escribe algo antes de guardar.'); return false; }
      const base = note ? { ...note } : { id: id(), createdAt: nowISO() };
      Object.assign(base, { title: String(form.get('title') || '').trim(), content, updatedAt: nowISO() });
      if (note) state.personalNotes = state.personalNotes.map(n => n.id === note.id ? base : n); else state.personalNotes.unshift(base);
      await saveState(); render(); notify(note ? 'Nota actualizada.' : 'Nota guardada.');
    }, { eyebrow: 'NOTAS PERSONALES' });
  }

  async function deleteById(collection, itemId, label, parentGameId = null) {
    if (!confirm(`¿Seguro que quieres eliminar ${label}? Esta acción no se puede deshacer.`)) return;
    if (parentGameId) {
      const game = state.games.find(g => g.id === parentGameId); if (game) game.notes = (game.notes || []).filter(n => n.id !== itemId);
    } else state[collection] = state[collection].filter(item => item.id !== itemId);
    await saveState(); render(); notify('Elemento eliminado.');
  }

  async function toBackupValue(value) {
    if (value instanceof Blob) {
      const bytes = new Uint8Array(await value.arrayBuffer());
      let binary = ''; const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      return { __type: 'Blob', mime: value.type, base64: btoa(binary) };
    }
    if (Array.isArray(value)) return Promise.all(value.map(toBackupValue));
    if (value && typeof value === 'object') {
      const out = {}; for (const [key, val] of Object.entries(value)) out[key] = await toBackupValue(val); return out;
    }
    return value;
  }
  function fromBackupValue(value) {
    if (Array.isArray(value)) return value.map(fromBackupValue);
    if (value && typeof value === 'object') {
      if (value.__type === 'Blob' && typeof value.base64 === 'string') {
        const binary = atob(value.base64); const bytes = new Uint8Array(binary.length);
        for (let i=0;i<binary.length;i++) bytes[i] = binary.charCodeAt(i);
        return new Blob([bytes], { type: value.mime || 'application/octet-stream' });
      }
      const out = {}; for (const [key,val] of Object.entries(value)) out[key] = fromBackupValue(val); return out;
    }
    return value;
  }
  async function exportBackup() {
    notify('Preparando la copia de seguridad...');
    const payload = { format: 'organizador-personal-backup', version: 2, exportedAt: nowISO(), data: await toBackupValue(state) };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = `organizador-personal-${new Date().toISOString().slice(0,10)}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000); notify('Copia de seguridad exportada.');
  }
  async function importBackup(file) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.format !== 'organizador-personal-backup' || !parsed.data || ![1,2].includes(parsed.version)) throw new Error('El archivo no es una copia válida de esta aplicación.');
      if (!confirm('La importación sustituirá todos los datos guardados actualmente en esta aplicación. ¿Continuar?')) return;
      const imported = fromBackupValue(parsed.data);
      const arrayKeys = ['judo', 'workouts', 'workoutLogs', 'games', 'personalNotes'];
      if (!imported || typeof imported !== 'object' || arrayKeys.some(key => !Array.isArray(imported[key]))) throw new Error('La copia no contiene todos los apartados esperados.');
      const base = freshState();
      const previous = state; state = normalizeState({ ...base, ...imported });
      try { await saveState(); } catch (error) { state = previous; throw error; } navigate('home'); notify('Copia importada correctamente.');
    } catch (error) { console.error(error); alert(error.message || 'No se pudo leer la copia de seguridad.'); }
    finally { importInput.value = ''; }
  }

  function refreshCollection(containerId, renderer, collection) {
    const container = document.getElementById(containerId); if (!container) return;
    if (collection === 'judo') {
      const cats = ['Todas', 'Nage-waza', 'Katame-waza', 'Atemi-waza', 'Otras'];
      const selected = window.judoFilter || 'Todas';
      const items = state.judo.filter(item => (!window.judoSearch || `${item.name} ${item.japanese} ${item.category} ${item.subcategory}`.toLowerCase().includes(window.judoSearch)) && (selected === 'Todas' || item.category === selected));
      container.innerHTML = items.length ? items.map(renderer).join('') : emptyState('book', state.judo.length ? 'No hay resultados' : 'Tu biblioteca empieza aquí', state.judo.length ? 'Prueba con otro término o cambia el filtro.' : 'Añade tu primera técnica y guarda su descripción, pasos, imágenes o vídeos.', state.judo.length ? '' : 'Añadir técnica', 'add-judo');
    } else if (collection === 'games') {
      const items = state.games.filter(g => !window.gamesSearch || `${g.title} ${g.platform}`.toLowerCase().includes(window.gamesSearch));
      container.innerHTML = items.length ? items.map(renderer).join('') : emptyState('gamepad', state.games.length ? 'No hay resultados' : 'Tu biblioteca está vacía', state.games.length ? 'Prueba con otro nombre o plataforma.' : 'Añade un videojuego y empieza a crear notas dentro de su ficha.', state.games.length ? '' : 'Añadir videojuego', 'add-game');
    } else {
      const items = state.personalNotes.filter(n => !window.notesSearch || `${n.title} ${n.content}`.toLowerCase().includes(window.notesSearch));
      container.innerHTML = items.length ? items.map(n => `<article class="note-card"><button data-action="edit-personal-note" data-id="${esc(n.id)}"><h3>${esc(n.title || 'Nota sin título')}</h3><div class="note-preview">${esc(n.content || '')}</div></button><div class="note-card-footer"><span>${dateLabel(n.updatedAt || n.createdAt)}</span><button class="text-link" data-action="delete-personal-note" data-id="${esc(n.id)}">Eliminar</button></div></article>`).join('') : emptyState('note', state.personalNotes.length ? 'No hay resultados' : 'Aún no has escrito ninguna nota', state.personalNotes.length ? 'Prueba con otras palabras.' : 'Crea una nota rápida y guárdala aquí.', state.personalNotes.length ? '' : 'Nueva nota', 'add-personal-note');
    }
  }

  document.body.addEventListener('click', async event => {
    const pageButton = event.target.closest('[data-page]');
    if (pageButton) { navigate(pageButton.dataset.page); return; }
    const button = event.target.closest('[data-action]'); if (!button) return;
    const action = button.dataset.action; const itemId = button.dataset.id;
    switch (action) {
      case 'add-judo': openJudoModal(); break;
      case 'open-judo': navigate('judo-detail', itemId); break;
      case 'edit-judo': openJudoModal(itemId); break;
      case 'delete-judo': if (confirm('¿Seguro que quieres eliminar esta técnica? Esta acción no se puede deshacer.')) { state.judo = state.judo.filter(x => x.id !== itemId); await saveState(); navigate('judo'); notify('Técnica eliminada.'); } break;
      case 'back-judo': navigate('judo'); break;
      case 'add-workout': openWorkoutModal(); break;
      case 'edit-workout': openWorkoutModal(itemId); break;
      case 'delete-workout':
        if (state.activeWorkout?.workoutId === itemId) { notify('No puedes eliminar un entrenamiento que tiene una sesión en curso.'); break; }
        await deleteById('workouts', itemId, 'este entrenamiento'); break;
      case 'start-workout': await startWorkout(itemId); break;
      case 'resume-workout': navigate('workout-run'); break;
      case 'finish-workout': await finishWorkout(); break;
      case 'add-set': { const ex=state.activeWorkout?.exercises.find(e=>e.id===itemId); if(ex){ex.sets=ex.sets||[];ex.sets.push({weight:'',reps:''});await saveState();render();} break; }
      case 'cancel-workout': if (confirm('¿Descartar la sesión en curso?')) { state.activeWorkout = null; await saveState(); navigate('gym'); } break;
      case 'back-gym': navigate('gym'); break;
      case 'add-game': openGameModal(); break;
      case 'open-game': navigate('game-detail', itemId); break;
      case 'edit-game': openGameModal(itemId); break;
      case 'delete-game': if (confirm('¿Seguro que quieres eliminar este videojuego y sus notas? Esta acción no se puede deshacer.')) { state.games = state.games.filter(x => x.id !== itemId); await saveState(); navigate('games'); notify('Videojuego eliminado.'); } break;
      case 'back-games': navigate('games'); break;
      case 'add-game-note': openGameNoteModal(itemId); break;
      case 'edit-game-note': openGameNoteModal(button.dataset.gameId, itemId); break;
      case 'delete-game-note': await deleteById('games', itemId, 'esta nota', button.dataset.gameId); break;
      case 'add-personal-note': openPersonalNoteModal(); break;
      case 'edit-personal-note': openPersonalNoteModal(itemId); break;
      case 'delete-personal-note': await deleteById('personalNotes', itemId, 'esta nota'); break;
      case 'export-backup': await exportBackup(); break;
      case 'import-backup': importInput.click(); break;
    }
  });

  document.body.addEventListener('input', event => {
    if (event.target.id === 'judo-search') { window.judoSearch = event.target.value.toLowerCase().trim(); refreshCollection('judo-grid', renderJudoCard, 'judo'); }
    if (event.target.id === 'games-search') { window.gamesSearch = event.target.value.toLowerCase().trim(); refreshCollection('games-grid', renderGameCard, 'games'); }
    if (event.target.id === 'notes-search') { window.notesSearch = event.target.value.toLowerCase().trim(); refreshCollection('notes-grid', null, 'notes'); }
    if (event.target.matches('[data-run-field]')) { const ex=state.activeWorkout?.exercises.find(e=>e.id===event.target.dataset.runId); if(ex) ex[event.target.dataset.runField]=event.target.value; }
    if (event.target.matches('[data-set-weight], [data-set-reps]')) { const ex=state.activeWorkout?.exercises.find(e=>e.id===(event.target.dataset.setWeight||event.target.dataset.setReps)); const i=Number(event.target.dataset.setIndex); if(ex?.sets?.[i]) ex.sets[i][event.target.hasAttribute('data-set-weight')?'weight':'reps']=event.target.value; }
  });
  document.body.addEventListener('change', async event => {
    if (event.target.id === 'judo-filter') { window.judoFilter = event.target.value; refreshCollection('judo-grid', renderJudoCard, 'judo'); }
    if (event.target.matches('[data-run-check]')) {
      const active = state.activeWorkout; const exercise = active?.exercises.find(e => e.id === event.target.dataset.runCheck);
      if (exercise) { exercise.completed = event.target.checked; await saveState(); render(); }
    }
    if (event.target.matches('[data-run-field]')) { const ex=state.activeWorkout?.exercises.find(e=>e.id===event.target.dataset.runId); if(ex){ex[event.target.dataset.runField]=event.target.value;await saveState();} }
    if (event.target.matches('[data-set-weight], [data-set-reps]')) { const ex=state.activeWorkout?.exercises.find(e=>e.id===(event.target.dataset.setWeight||event.target.dataset.setReps)); const i=Number(event.target.dataset.setIndex); if(ex?.sets?.[i]){ex.sets[i][event.target.hasAttribute('data-set-weight')?'weight':'reps']=event.target.value;await saveState();} }
  });
  importInput.addEventListener('change', () => importBackup(importInput.files?.[0]));

  async function init() {
    try {
      db = await openDB();
      const stored = await dbGet(APP_KEY);
      if (stored && typeof stored === 'object') { state = normalizeState(stored); await dbPut(APP_KEY, state); }
      else await dbPut(APP_KEY, state);
    } catch (error) {
      console.error(error);
      app.innerHTML = `<div class="empty-state"><div class="empty-icon">${icon('info')}</div><h3>No se pudo abrir el almacenamiento</h3><p>Abre esta aplicación desde un navegador moderno y comprueba que el almacenamiento del sitio esté permitido.</p></div>`;
      return;
    }
    render();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(error => console.warn('No se pudo registrar el modo sin conexión:', error));
    }
  }
  init();
})();
