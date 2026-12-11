(() => {
  'use strict';

  const ITEMS_KEY = 'kinopolka.items.v1';
  const PREFS_KEY = 'kinopolka.prefs.v1';
  const THEME_KEY = 'kinopolka.theme';
  const BACKUP_KEY = 'kinopolka.backup.v1';
  const DELETED_ITEMS_KEY = 'kinopolka.deleted.v1';
  const TMDB_API_KEY = 'kinopolka.tmdb.apiKey';
  const TMDB_REGION_KEY = 'kinopolka.tmdb.region';
  const MAX_IMPORT = 5000;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const BACKUP_REMIND_DAYS = 14;
  const BACKUP_SNOOZE_DAYS = 7;

  const TYPES = {
    movie: { label: 'Фильм', plural: 'Фильмы', icon: 'film', episodic: false },
    anime: { label: 'Аниме', plural: 'Аниме', icon: 'sparkles', episodic: true },
    series: { label: 'Сериал', plural: 'Сериалы', icon: 'tv', episodic: true }
  };

  const STATUSES = {
    want: { label: 'Хочу посмотреть', short: 'Хочу', color: '#fbbf24', icon: 'bookmark' },
    watching: { label: 'Смотрю', short: 'Смотрю', color: '#22d3ee', icon: 'play-circle' },
    watched: { label: 'Просмотрено', short: 'Просмотрено', color: '#34d399', icon: 'check-circle' },
    dropped: { label: 'Брошено', short: 'Брошено', color: '#fb7185', icon: 'x-circle' }
  };

  const STATUS_META = {
    all: { title: 'Все тайтлы', sub: 'Фильмы, сериалы и аниме — всё в одном месте.' },
    want: { title: 'Хочу посмотреть', sub: 'То, до чего хочется добраться в ближайшее время.' },
    watching: { title: 'Смотрю', sub: 'Сейчас в процессе — не забудьте, где остановились.' },
    watched: { title: 'Просмотрено', sub: 'Всё, что уже посмотрено и оценено.' },
    dropped: { title: 'Брошено', sub: 'То, что не зашло — здесь тоже есть свои истории.' }
  };

  const EMPTY_STATUS_TEXT = {
    all: 'Добавьте первый фильм, сериал или аниме — и он поселится здесь.',
    want: 'Добавьте то, что откладываете на потом, — и список желаемого начнёт расти.',
    watching: 'Отметьте то, что смотрите прямо сейчас, и не теряйте место, где остановились.',
    watched: 'Здесь появятся тайтлы, которые вы отметите просмотренными.',
    dropped: 'Тут будет то, что не зашло. Это тоже часть истории.'
  };

  const SORT_OPTIONS = new Set(['added', 'title', 'rating', 'year']);
  const GENRES = ['Драма', 'Комедия', 'Фэнтези', 'Боевик', 'Романтика', 'Триллер', 'Детектив', 'Фантастика', 'Приключения', 'Ужасы', 'Сёнэн', 'Сёдзё', 'Повседневность', 'Мистика', 'Спорт'];
  const TYPE_WORDS = [
    ['anime', /(^|\s)(аниме|мультсериал|мультсериалы)(\s|$)/i],
    ['series', /(^|\s)(сериал|сериалы|дорама|дорамы)(\s|$)/i],
    ['movie', /(^|\s)(фильм|фильмы|кино|мультфильм|мультфильмы)(\s|$)/i]
  ];
  const HEADER_WORDS = new Set([
    'аниме', 'сериал', 'сериалы', 'фильм', 'фильмы', 'кино', 'мультфильм', 'мультфильмы', 'мультсериал', 'мультсериалы',
    'дорама', 'дорамы', 'хочу', 'посмотреть', 'смотрю', 'просмотрено', 'просмотренные', 'просмотренный',
    'брошено', 'брошенные', 'брошенный', 'планирую', 'в', 'планах', 'список', 'мой', 'любимое'
  ]);

  const GENRE_TRANSLATIONS = {
    action: 'Боевик', adventure: 'Приключения', comedy: 'Комедия', drama: 'Драма', fantasy: 'Фэнтези',
    horror: 'Ужасы', mystery: 'Детектив', romance: 'Романтика', 'sci-fi': 'Фантастика', 'science fiction': 'Фантастика',
    'slice of life': 'Повседневность', sports: 'Спорт', supernatural: 'Мистика', thriller: 'Триллер',
    animation: 'Анимация', anime: 'Аниме', family: 'Семейный', crime: 'Криминал', documentary: 'Документальный',
    music: 'Музыка', war: 'Военный', western: 'Вестерн', history: 'История', 'tv movie': 'ТВ-фильм',
    ecchi: 'Этти', mecha: 'Меха', psychological: 'Психологическое', school: 'Школа', shounen: 'Сёнэн', shoujo: 'Сёдзё'
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const ico = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const uid = () => {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  };

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);

  const el = {
    search: $('#searchInput'),
    searchKbd: $('#searchKbd'),
    sort: $('#sortSelect'),
    grid: $('#grid'),
    empty: $('#empty'),
    emptyTitle: $('#emptyTitle'),
    emptyText: $('#emptyText'),
    emptyAction: $('#emptyAction'),
    emptyActionLabel: $('#emptyActionLabel'),
    emptyHint: $('#emptyHint'),
    emptyTextImport: $('#emptyTextImport'),
    pageTitle: $('#pageTitle'),
    pageSub: $('#pageSub'),
    countPill: $('#countPill'),
    resetFilters: $('#resetFilters'),
    genreFilter: $('#genreFilter'),
    favoriteFilter: $('#favoriteFilter'),
    ring: $('#collectionRing'),
    ringValue: $('#ringValue'),
    ringCaption: $('#ringCaption'),
    addBtn: $('#addBtn'),
    randomBtn: $('#randomBtn'),
    themeToggle: $('#themeToggle'),
    moreBtn: $('#moreBtn'),
    moreMenu: $('#moreMenu'),
    importInput: $('#importInput'),
    backupBanner: $('#backupBanner'),
    backupText: $('#backupText'),
    backupNow: $('#backupNow'),
    backupLater: $('#backupLater'),
    dialog: $('#itemDialog'),
    form: $('#itemForm'),
    modalBody: $('#modalBody'),
    modalEyebrow: $('#modalEyebrow'),
    modalTitle: $('#modalTitle'),
    titleField: $('#titleField'),
    fTitle: $('#fTitle'),
    titleError: $('#titleError'),
    autofillBtn: $('#autofillBtn'),
    autofillHint: $('#autofillHint'),
    autofillResult: $('#autofillResult'),
    watchItemAction: $('#watchItemAction'),
    openWatchFromModalBtn: $('#openWatchFromModalBtn'),
    typeSeg: $('#typeSeg'),
    statusSeg: $('#statusSeg'),
    fFavorite: $('#fFavorite'),
    fYear: $('#fYear'),
    fRating: $('#fRating'),
    ratingValue: $('#ratingValue'),
    fGenres: $('#fGenres'),
    genreChips: $('#genreChips'),
    seasonsField: $('#seasonsField'),
    seasonEditor: $('#seasonEditor'),
    seasonsSummary: $('#seasonsSummary'),
    addSeasonBtn: $('#addSeasonBtn'),
    fPoster: $('#fPoster'),
    fNotes: $('#fNotes'),
    deleteItemBtn: $('#deleteItemBtn'),
    cancelBtn: $('#cancelBtn'),
    closeModalBtn: $('#closeModalBtn'),
    saveBtn: $('#saveBtn'),
    randomDialog: $('#randomDialog'),
    closeRandomBtn: $('#closeRandomBtn'),
    randomType: $('#randomType'),
    randomGenre: $('#randomGenre'),
    randomResult: $('#randomResult'),
    randomRerollBtn: $('#randomRerollBtn'),
    randomOpenBtn: $('#randomOpenBtn'),
    statsDialog: $('#statsDialog'),
    closeStatsBtn: $('#closeStatsBtn'),
    statsBody: $('#statsBody'),
    textImportDialog: $('#textImportDialog'),
    closeTextImportBtn: $('#closeTextImportBtn'),
    textImportInput: $('#textImportInput'),
    textImportType: $('#textImportType'),
    textImportPreview: $('#textImportPreview'),
    textImportCount: $('#textImportCount'),
    textImportApplyBtn: $('#textImportApplyBtn'),
    cancelTextImportBtn: $('#cancelTextImportBtn'),
    syncSetupDialog: $('#syncSetupDialog'),
    closeSyncSetupBtn: $('#closeSyncSetupBtn'),
    saveSyncTokenBtn: $('#saveSyncTokenBtn'),
    cancelSyncSetupBtn: $('#cancelSyncSetupBtn'),
    resetSyncTokenBtn: $('#resetSyncTokenBtn'),
    syncTokenInput: $('#syncTokenInput'),
    watchDialog: $('#watchDialog'),
    closeWatchBtn: $('#closeWatchBtn'),
    watchEyebrow: $('#watchEyebrow'),
    watchTitle: $('#watchTitle'),
    watchSubtitle: $('#watchSubtitle'),
    watchRegionSelect: $('#watchRegionSelect'),
    watchRefreshBtn: $('#watchRefreshBtn'),
    watchSettingsToggle: $('#watchSettingsToggle'),
    watchKeyPanel: $('#watchKeyPanel'),
    tmdbApiKeyInput: $('#tmdbApiKeyInput'),
    watchSaveApiKeyBtn: $('#watchSaveApiKeyBtn'),
    watchRemoveApiKeyBtn: $('#watchRemoveApiKeyBtn'),
    watchResults: $('#watchResults'),
    toast: $('#toast'),
    toastIcon: $('#toastIcon'),
    toastText: $('#toastText'),
    toastAction: $('#toastAction'),
    toastClose: $('#toastClose')
  };

  const state = {
    items: [],
    deleted: [],
    status: 'all',
    type: 'all',
    genre: 'all',
    favoriteOnly: false,
    search: '',
    sort: 'added',
    view: 'grid',
    editingId: null,
    formType: 'series',
    formStatus: 'want',
    formSeasons: [],
    highlightId: null,
    toastTimer: null,
    toastActionHandler: null,
    autofillToken: 0,
    autofillLoading: false,
    autofillResult: null,
    randomPickId: null,
    textImportPrepared: [],
    watchCurrentItem: null,
    watchRequestId: 0
  };

  // ===== Хранение =====

  function clampInt(value, min, max, fallback = 0) {
    const number = typeof value === 'number' ? value : parseInt(String(value).replace(/\s+/g, ''), 10);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, Math.round(number)));
  }

  function parseYear(value) {
    if (value === null || value === undefined || value === '') return '';
    const number = parseInt(value, 10);
    if (!Number.isFinite(number)) return '';
    if (number < 1888 || number > 2100) return '';
    return number;
  }

  function normalizeGenres(value) {
    const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
    const seen = new Set();
    const result = [];
    for (const genre of raw) {
      const text = String(genre).trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!text) continue;
      const key = text.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(text);
      if (result.length >= 12) break;
    }
    return result;
  }

  const parseGenreInput = (value) => normalizeGenres(value);

  function translateGenres(value) {
    const raw = Array.isArray(value) ? value : value ? [value] : [];
    return normalizeGenres(raw.map((genre) => {
      const key = String(genre).toLowerCase().trim();
      return GENRE_TRANSLATIONS[key] || genre;
    }));
  }

  function normalizeSeasonRecord(raw, fallbackNumber) {
    if (!raw || typeof raw !== 'object') return null;
    const number = clampInt(raw.number ?? raw.season ?? fallbackNumber, 1, 99, fallbackNumber);
    if (!number) return null;
    const total = clampInt(raw.episodesTotal ?? raw.total, 0, 9999, 0);
    let watched = clampInt(raw.episodesWatched ?? raw.watched, 0, 9999, 0);
    if (total > 0) watched = Math.min(watched, total);
    return { number, episodesTotal: total, episodesWatched: watched };
  }

  function normalizeItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 160) : '';
    if (!title) return null;

    const now = Date.now();
    const createdAt = Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0 ? Number(raw.createdAt) : now;
    const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0 ? Number(raw.updatedAt) : createdAt;
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 100) : uid();
    const type = TYPES[raw.type] ? raw.type : 'movie';
    const episodic = TYPES[type].episodic;

    const seasons = [];
    if (episodic) {
      if (Array.isArray(raw.seasons)) {
        const seen = new Set();
        raw.seasons.forEach((entry, index) => {
          const season = normalizeSeasonRecord(entry, index + 1);
          if (!season || seen.has(season.number)) return;
          seen.add(season.number);
          seasons.push(season);
        });
        seasons.sort((a, b) => a.number - b.number);
      }
      if (!seasons.length) {
        const legacySeason = clampInt(raw.season, 0, 99, 0);
        const legacyTotal = clampInt(raw.episodesTotal, 0, 9999, 0);
        const legacyWatched = clampInt(raw.episodesWatched, 0, 9999, 0);
        if (legacySeason || legacyTotal || legacyWatched) {
          const number = legacySeason || 1;
          seasons.push({
            number,
            episodesTotal: legacyTotal,
            episodesWatched: legacyTotal > 0 ? Math.min(legacyWatched, legacyTotal) : legacyWatched
          });
        }
      }
    }

    let activeSeason = clampInt(raw.activeSeason, 0, 99, 0);
    if (!seasons.some((season) => season.number === activeSeason)) {
      activeSeason = seasons[0] ? seasons[0].number : 1;
    }

    return {
      id,
      title,
      type,
      status: STATUSES[raw.status] ? raw.status : 'want',
      rating: clampInt(raw.rating, 0, 10, 0),
      year: parseYear(raw.year),
      genres: normalizeGenres(raw.genres),
      poster: typeof raw.poster === 'string' ? raw.poster.trim().slice(0, 2000) : '',
      notes: typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 1000) : '',
      favorite: Boolean(raw.favorite),
      seasons,
      activeSeason,
      createdAt,
      updatedAt
    };
  }

  function loadItems() {
    try {
      const raw = JSON.parse(localStorage.getItem(ITEMS_KEY) || 'null');
      const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.items) ? raw.items : [];
      return list.map(normalizeItem).filter(Boolean);
    } catch (error) {
      return [];
    }
  }

  function normalizeDeletedItems(raw) {
    if (!Array.isArray(raw)) return [];
    const byId = new Map();
    for (const entry of raw) {
      if (!entry || typeof entry.id !== 'string' || !entry.id.trim()) continue;
      const deletedAt = Number(entry.deletedAt);
      if (!Number.isFinite(deletedAt) || deletedAt <= 0) continue;
      const id = entry.id.trim().slice(0, 100);
      const previous = byId.get(id);
      if (!previous || deletedAt > previous.deletedAt) byId.set(id, { id, deletedAt });
    }
    return Array.from(byId.values());
  }

  function loadDeletedItems() {
    try {
      return normalizeDeletedItems(JSON.parse(localStorage.getItem(DELETED_ITEMS_KEY) || '[]'));
    } catch (error) {
      return [];
    }
  }

  function recordDeletedItem(id, deletedAt = Date.now()) {
    if (!id) return;
    const existing = state.deleted.find((entry) => entry.id === id);
    if (existing) existing.deletedAt = Math.max(existing.deletedAt, deletedAt);
    else state.deleted.push({ id, deletedAt });
  }

  function clearDeletedItem(id) {
    state.deleted = state.deleted.filter((entry) => entry.id !== id);
  }

  function loadPrefs() {
    let prefs = {};
    try {
      prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {};
    } catch (error) {
      prefs = {};
    }
    return {
      sort: SORT_OPTIONS.has(prefs.sort) ? prefs.sort : 'added',
      view: prefs.view === 'list' ? 'list' : 'grid'
    };
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ sort: state.sort, view: state.view }));
    } catch (error) {
      /* полка продолжит работать в памяти */
    }
  }

  function persist() {
    try {
      localStorage.setItem(ITEMS_KEY, JSON.stringify({ version: 2, items: state.items }));
      localStorage.setItem(DELETED_ITEMS_KEY, JSON.stringify(state.deleted));
    } catch (error) {
      showToast('Не удалось сохранить. Возможно, в браузере закончилось место.', 'error');
    }
  }

  function loadBackupMeta() {
    try {
      const raw = JSON.parse(localStorage.getItem(BACKUP_KEY) || '{}') || {};
      return {
        lastBackupAt: Number(raw.lastBackupAt) || 0,
        snoozedUntil: Number(raw.snoozedUntil) || 0
      };
    } catch (error) {
      return { lastBackupAt: 0, snoozedUntil: 0 };
    }
  }

  function saveBackupMeta(meta) {
    try {
      localStorage.setItem(BACKUP_KEY, JSON.stringify(meta));
    } catch (error) {
      /* напоминание просто не запомнится */
    }
  }

  function currentTheme() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (error) {
      /* тема просто не запомнится */
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f5fa' : '#07090f');
    el.themeToggle.innerHTML = ico(theme === 'light' ? 'moon' : 'sun');
    const label = theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему';
    el.themeToggle.title = label;
    el.themeToggle.setAttribute('aria-label', label);
  }

  // ===== Утилиты текста =====

  function plural(number, one, few, many) {
    const abs = Math.abs(Number(number)) % 100;
    const last = abs % 10;
    if (abs >= 11 && abs <= 14) return many;
    if (last === 1) return one;
    if (last >= 2 && last <= 4) return few;
    return many;
  }

  const titlesWord = (number) => plural(number, 'тайтл', 'тайтла', 'тайтлов');
  const episodesWord = (number) => plural(number, 'серия', 'серии', 'серий');
  const seasonsWord = (number) => plural(number, 'сезон', 'сезона', 'сезонов');
  const daysWord = (number) => plural(number, 'день', 'дня', 'дней');
  const seasonLabel = (season) => `${season} ${seasonsWord(season)}`;

  const normalizeText = (value) => String(value).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

  function titleInitial(title) {
    const clean = title.trim();
    if (!clean) return '?';
    const first = Array.from(clean)[0] || '?';
    return first.toUpperCase();
  }

  function titleHues(title) {
    let hash = 0;
    for (let i = 0; i < title.length; i += 1) {
      hash = (Math.imul(hash, 31) + title.charCodeAt(i)) | 0;
    }
    const positive = Math.abs(hash);
    const first = positive % 360;
    const second = (first + 42 + (positive >> 8) % 90) % 360;
    return [first, second];
  }

  const itemKey = (item) => `${normalizeText(item.title)}|${item.type}`;

  // ===== Сезоны =====

  function getActiveSeason(item) {
    if (!item || !item.seasons || !item.seasons.length) return null;
    return item.seasons.find((season) => season.number === item.activeSeason) || item.seasons[0];
  }

  function seasonIsDone(season) {
    return Boolean(season && season.episodesTotal > 0 && season.episodesWatched >= season.episodesTotal);
  }

  function hasIncompleteSeason(item) {
    if (!item || !item.seasons.length) return true;
    return item.seasons.some((season) => !seasonIsDone(season));
  }

  function allSeasonsComplete(item) {
    return Boolean(item && item.seasons.length && item.seasons.every(seasonIsDone));
  }

  function seasonEpisodesSummary(item) {
    const total = item.seasons.reduce((sum, season) => sum + Math.max(season.episodesTotal, season.episodesWatched), 0);
    const watched = item.seasons.reduce((sum, season) => sum + Math.min(season.episodesWatched, Math.max(season.episodesTotal, season.episodesWatched)), 0);
    return { total, watched };
  }

  // ===== Выборка и сортировка =====

  function getCounts() {
    const counts = { all: state.items.length, want: 0, watching: 0, watched: 0, dropped: 0 };
    for (const item of state.items) counts[item.status] += 1;
    return counts;
  }

  function sortItems(a, b) {
    const byAdded = b.createdAt - a.createdAt;
    if (state.sort === 'title') {
      return a.title.localeCompare(b.title, 'ru', { sensitivity: 'base' }) || byAdded;
    }
    if (state.sort === 'rating') {
      return (b.rating || 0) - (a.rating || 0) || byAdded;
    }
    if (state.sort === 'year') {
      return (Number(b.year) || 0) - (Number(a.year) || 0) || byAdded;
    }
    return byAdded;
  }

  function matchesGenre(item) {
    if (state.genre === 'all') return true;
    return item.genres.some((genre) => normalizeText(genre) === normalizeText(state.genre));
  }

  function getFilteredItems() {
    const terms = normalizeText(state.search).split(' ').filter(Boolean);
    return state.items
      .filter((item) => state.status === 'all' || item.status === state.status)
      .filter((item) => state.type === 'all' || item.type === state.type)
      .filter(matchesGenre)
      .filter((item) => !state.favoriteOnly || item.favorite)
      .filter((item) => {
        if (!terms.length) return true;
        const seasonText = item.seasons.map((season) => `сезон ${season.number}`).join(' ');
        const haystack = normalizeText([
          item.title,
          item.genres.join(' '),
          item.notes,
          item.year,
          seasonText,
          item.favorite ? 'избранное' : '',
          TYPES[item.type].label
        ].join(' '));
        return terms.every((term) => haystack.includes(term));
      })
      .sort(sortItems);
  }

  // ===== Отрисовка =====

  function renderSeasons(item) {
    if (!TYPES[item.type].episodic || item.seasons.length < 2) return '';
    const chips = item.seasons.map((season) => {
      const active = season.number === item.activeSeason;
      const done = seasonIsDone(season);
      const progress = season.episodesTotal > 0
        ? `${season.episodesWatched} из ${season.episodesTotal} ${episodesWord(season.episodesTotal)}`
        : season.episodesWatched > 0
          ? `${season.episodesWatched} ${episodesWord(season.episodesWatched)}`
          : 'без прогресса';
      return `<button type="button" class="season-chip${active ? ' is-active' : ''}${done ? ' is-done' : ''}" data-action="season" data-season="${season.number}" aria-pressed="${active}" title="Сезон ${season.number}: ${esc(progress)}" aria-label="Сезон ${season.number}: ${esc(progress)}">${season.number}</button>`;
    }).join('');
    return `<div class="season-chips" role="group" aria-label="Быстрый выбор сезона"><span class="season-chips-label">Сезон</span>${chips}</div>`;
  }

  function renderEpisodes(item) {
    if (!TYPES[item.type].episodic) return '';
    const season = getActiveSeason(item);
    const total = season ? season.episodesTotal : 0;
    const watched = season ? season.episodesWatched : 0;
    const isWatching = item.status === 'watching';
    const relevant = isWatching || watched > 0 || total > 0;
    if (!relevant) return '';

    const percent = total > 0 ? Math.min(100, Math.round((watched / total) * 100)) : 0;
    const canAdd = isWatching && hasIncompleteSeason(item);
    const seasonNote = item.seasons.length > 1 && season ? ` · сезон ${season.number}` : '';
    let label;
    if (total > 0) label = `${watched} из ${total} ${episodesWord(total)}`;
    else if (watched > 0) label = `${watched} ${episodesWord(watched)}`;
    else label = 'Отмечайте серии по ходу';

    const bar = total > 0 && watched > 0
      ? `<div class="progress-track"><span style="width:${percent}%"></span></div>`
      : '';

    return `<div class="episode-block">${bar}<div class="episode-row"><span>${esc(label + seasonNote)}</span>${
      canAdd ? `<button type="button" class="episode-btn" data-action="episode" aria-label="Отметить ещё одну серию (+1)">+1</button>` : ''
    }</div></div>`;
  }

  function renderTags(item) {
    if (!item.genres.length) return '';
    const limit = state.view === 'list' ? 4 : 2;
    const tags = item.genres.slice(0, limit).map((genre) => (
      `<button type="button" class="tag" data-action="genre" data-genre="${esc(genre)}" title="Показать только жанр «${esc(genre)}»">${esc(genre)}</button>`
    ));
    if (item.genres.length > limit) tags.push(`<span class="tag">+${item.genres.length - limit}</span>`);
    return `<div class="card-tags">${tags.join('')}</div>`;
  }

  function renderCard(item, index) {
    const type = TYPES[item.type];
    const status = STATUSES[item.status];
    const [hue1, hue2] = titleHues(item.title);
    const meta = [item.year, type.label, item.seasons.length ? seasonLabel(item.seasons.length) : ''].filter(Boolean);
    const noteIndicator = item.notes ? `<span class="note-indicator" title="Есть заметка">${ico('note')}</span>` : '';
    const flags = `<div class="card-flags">
      <span class="status-tag"><span class="status-dot" style="--dot:${status.color}"></span>${esc(status.short)}</span>
      ${item.rating ? `<span class="rating-tag">${ico('star')}${item.rating}</span>` : ''}
    </div>`;
    const posterImage = item.poster
      ? `<img class="poster-img" src="${esc(posterDisplayUrl(item.poster))}" data-direct-src="${esc(item.poster)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
      : '';
    const favTitle = item.favorite ? 'Убрать из избранного' : 'Добавить в избранное';

    return `<article class="card${state.highlightId === item.id ? ' is-new' : ''}" data-id="${esc(item.id)}" role="listitem" style="--i:${Math.min(index, 12)}">
      <div class="poster">
        <div class="poster-fallback" style="--h1:${hue1};--h2:${hue2}">
          <span class="poster-ghost" aria-hidden="true">${esc(titleInitial(item.title))}</span>
          <div class="poster-caption">
            <span class="poster-caption-type">${esc(type.label)}</span>
            <span class="poster-caption-title">${esc(item.title)}</span>
          </div>
        </div>
        ${posterImage}
        <div class="poster-shade"></div>
        <button type="button" class="poster-open" data-action="open" aria-label="Открыть «${esc(item.title)}»"></button>
        <div class="poster-badges">
          <span class="status-pill"><span class="status-dot" style="--dot:${status.color}"></span>${esc(status.short)}</span>
          ${item.rating ? `<span class="rating-pill">${ico('star')}${item.rating}</span>` : ''}
        </div>
        <div class="poster-actions">
          <button type="button" class="glass-btn" data-action="watch" title="Где посмотреть?" aria-label="Где посмотреть?">${ico('play-circle')}</button>
          <button type="button" class="glass-btn" data-action="edit" title="Редактировать" aria-label="Редактировать">${ico('pencil')}</button>
          <button type="button" class="glass-btn" data-action="delete" title="Удалить" aria-label="Удалить">${ico('trash')}</button>
        </div>
      </div>
      <div class="card-body">
        <div class="card-title-row">
          <h2 class="card-title" title="${esc(item.title)}">${esc(item.title)}${noteIndicator}</h2>
          <button type="button" class="fav-btn${item.favorite ? ' is-fav' : ''}" data-action="favorite" aria-pressed="${item.favorite}" title="${favTitle}" aria-label="${favTitle}: «${esc(item.title)}»">${ico('heart')}</button>
        </div>
        <p class="card-meta">${meta.map((part, i) => `${i ? '<span class="meta-dot"></span>' : ''}<span>${esc(part)}</span>`).join('')}</p>
        ${flags}
        ${renderTags(item)}
        ${renderSeasons(item)}
        ${renderEpisodes(item)}
        ${item.notes ? `<p class="card-note">${esc(item.notes)}</p>` : ''}
      </div>
      <div class="card-actions">
        <button type="button" class="icon-btn" data-action="watch" title="Где посмотреть?" aria-label="Где посмотреть?">${ico('play-circle')}</button>
        <button type="button" class="icon-btn" data-action="edit" title="Редактировать" aria-label="Редактировать">${ico('pencil')}</button>
        <button type="button" class="icon-btn" data-action="delete" title="Удалить" aria-label="Удалить">${ico('trash')}</button>
      </div>
    </article>`;
  }

  function renderGrid(items) {
    el.grid.innerHTML = items.map((item, index) => renderCard(item, index)).join('');
    $$('.poster-img', el.grid).forEach(bindPosterImage);
    const newCard = el.grid.querySelector('.card.is-new');
    if (newCard) {
      state.highlightId = null;
      window.setTimeout(() => newCard.classList.remove('is-new'), 1400);
    }
  }

  function renderCounts() {
    const counts = getCounts();
    $$('.nav-count').forEach((badge) => {
      const value = counts[badge.dataset.count] || 0;
      badge.textContent = String(value);
      badge.dataset.zero = value === 0 ? 'true' : 'false';
    });
    $$('[data-status-filter]').forEach((button) => {
      const active = button.dataset.statusFilter === state.status;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    $$('[data-type-filter]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.typeFilter === state.type));
    });
  }

  function renderHeader(items) {
    const meta = STATUS_META[state.status];
    el.pageTitle.textContent = meta.title;
    el.countPill.textContent = String(items.length);
    if (state.search.trim()) {
      el.pageSub.textContent = `Поиск по запросу «${state.search.trim()}»`;
      return;
    }
    const parts = [];
    if (state.genre !== 'all') parts.push(state.genre);
    if (state.favoriteOnly) parts.push('Избранное');
    if (state.type !== 'all') parts.push(TYPES[state.type].plural);
    el.pageSub.textContent = parts.length ? `${parts.join(' · ')} — ${meta.sub}` : meta.sub;
  }

  function renderRing() {
    const total = state.items.length;
    const watched = state.items.filter((item) => item.status === 'watched').length;
    const percent = total ? Math.round((watched / total) * 100) : 0;
    el.ring.style.setProperty('--p', String(percent));
    el.ringValue.textContent = `${percent}%`;
    el.ringCaption.textContent = total
      ? `${watched} из ${total} ${titlesWord(total)}`
      : 'Пока пусто';
  }

  function renderEmpty(items) {
    if (items.length) {
      el.empty.hidden = true;
      el.grid.hidden = false;
      return;
    }
    el.grid.hidden = true;
    el.empty.hidden = false;

    let mode = 'add';
    let title = 'Полка пока пуста';
    let text = EMPTY_STATUS_TEXT.all;
    let label = 'Добавить тайтл';
    let hint = 'Всё сохраняется на устройстве и никуда не отправляется.';

    if (!state.items.length) {
      mode = 'add';
      title = 'Полка пока пуста';
      text = EMPTY_STATUS_TEXT.all;
      label = 'Добавить тайтл';
    } else if (state.search.trim()) {
      mode = 'reset';
      title = 'Ничего не нашлось';
      text = `По запросу «${state.search.trim()}» пусто. Попробуйте другое название, жанр или сбросьте фильтры.`;
      label = 'Сбросить фильтры';
      hint = '';
    } else if (state.type !== 'all' || state.genre !== 'all' || state.favoriteOnly) {
      mode = 'reset';
      title = 'В этой подборке пусто';
      text = 'Для выбранных фильтров пока нет тайтлов. Сбросьте фильтр или добавьте новый.';
      label = 'Сбросить фильтры';
      hint = '';
    } else {
      mode = 'add';
      title = 'На этой полке пусто';
      text = EMPTY_STATUS_TEXT[state.status] || EMPTY_STATUS_TEXT.all;
      label = 'Добавить тайтл';
      hint = state.status === 'want'
        ? 'Совет: сюда можно складывать всё, что советуют друзья.'
        : 'Всё сохраняется на устройстве и никуда не отправляется.';
    }

    el.empty.dataset.mode = mode;
    el.emptyTitle.textContent = title;
    el.emptyText.textContent = text;
    el.emptyActionLabel.textContent = label;
    el.emptyHint.textContent = hint;
    el.emptyHint.hidden = !hint;
    el.emptyTextImport.hidden = state.items.length > 0;
  }

  function renderGenreFilter() {
    const genres = Array.from(new Set(state.items.flatMap((item) => item.genres)))
      .sort((a, b) => a.localeCompare(b, 'ru', { sensitivity: 'base' }));
    if (state.genre !== 'all') {
      const match = genres.find((genre) => normalizeText(genre) === normalizeText(state.genre));
      state.genre = match || 'all';
    }
    el.genreFilter.innerHTML = '<option value="all">Все жанры</option>' + genres
      .map((genre) => `<option value="${esc(genre)}">${esc(genre)}</option>`)
      .join('');
    el.genreFilter.value = state.genre;
  }

  function renderBackupBanner() {
    const should = state.items.length >= 3;
    const meta = loadBackupMeta();
    const now = Date.now();
    const fresh = meta.lastBackupAt > 0 && now - meta.lastBackupAt < BACKUP_REMIND_DAYS * DAY_MS;
    const snoozed = meta.snoozedUntil > now;
    const show = should && !fresh && !snoozed;
    el.backupBanner.hidden = !show;
    if (!show) return;
    if (!meta.lastBackupAt) {
      el.backupText.textContent = 'Резервной копии ещё не было. Сохраните полку на случай очистки браузера.';
    } else {
      const days = Math.max(1, Math.floor((now - meta.lastBackupAt) / DAY_MS));
      el.backupText.textContent = `Последняя копия была ${days} ${daysWord(days)} назад.`;
    }
  }

  function render() {
    renderGenreFilter();
    const items = getFilteredItems();
    el.grid.classList.toggle('grid--list', state.view === 'list');
    renderGrid(items);
    renderEmpty(items);
    renderCounts();
    renderHeader(items);
    renderRing();
    renderBackupBanner();
    el.resetFilters.hidden = !(state.search || state.type !== 'all' || state.genre !== 'all' || state.favoriteOnly);
    el.favoriteFilter.setAttribute('aria-pressed', String(state.favoriteOnly));
    $$('[data-view]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.view === state.view));
    });
  }

  // ===== Уведомления =====

  function hideToast() {
    if (state.toastTimer) {
      window.clearTimeout(state.toastTimer);
      state.toastTimer = null;
    }
    state.toastActionHandler = null;
    el.toast.hidden = true;
    el.toastAction.hidden = true;
  }

  function showToast(message, variant = 'success', options = {}) {
    const icons = { success: 'check', error: 'alert', info: 'info' };
    const actionLabel = options.actionLabel || '';
    const onAction = typeof options.onAction === 'function' ? options.onAction : null;

    el.toast.className = 'toast' + (variant === 'error' ? ' toast--error' : variant === 'info' ? ' toast--info' : '');
    el.toastIcon.innerHTML = ico(icons[variant] || 'check');
    el.toastText.textContent = message;
    el.toastAction.textContent = actionLabel;
    el.toastAction.hidden = !actionLabel;
    state.toastActionHandler = onAction;
    el.toast.hidden = false;

    el.toast.style.animation = 'none';
    void el.toast.offsetWidth;
    el.toast.style.animation = '';

    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(hideToast, actionLabel ? 7000 : 4200);
  }

  // ===== Действия с тайтлами =====

  function deleteItem(id, fromModal = false) {
    const index = state.items.findIndex((item) => item.id === id);
    if (index < 0) {
      if (fromModal) closeModal();
      return;
    }
    const [removed] = state.items.splice(index, 1);
    const deletedAt = Math.max(Date.now(), Number(removed.updatedAt || 0) + 1);
    recordDeletedItem(removed.id, deletedAt);
    persist();
    render();
    if (fromModal) closeModal();

    showToast(`«${removed.title}» удалён с полки`, 'info', {
      actionLabel: 'Вернуть',
      onAction: () => {
        if (state.items.some((item) => item.id === removed.id)) return;
        const insertAt = Math.min(index, state.items.length);
        const deletedAt = state.deleted.find((entry) => entry.id === removed.id)?.deletedAt || 0;
        removed.updatedAt = Math.max(Date.now(), (Number(removed.updatedAt) || 0) + 1, deletedAt + 1);
        clearDeletedItem(removed.id);
        state.items.splice(insertAt, 0, removed);
        state.highlightId = removed.id;
        persist();
        render();
        showToast('Тайтл вернулся на полку');
      }
    });
  }

  function toggleFavorite(id) {
    const item = state.items.find((entry) => entry.id === id);
    if (!item) return;
    item.favorite = !item.favorite;
    item.updatedAt = Date.now();
    persist();
    render();
  }

  function selectSeason(id, number) {
    const item = state.items.find((entry) => entry.id === id);
    if (!item || !item.seasons.some((season) => season.number === number)) return;
    item.activeSeason = number;
    item.updatedAt = Date.now();
    persist();
    render();
  }

  function incrementEpisode(id) {
    const item = state.items.find((entry) => entry.id === id);
    if (!item || !TYPES[item.type].episodic) return;

    let target = getActiveSeason(item);
    if (!target) {
      target = { number: 1, episodesTotal: 0, episodesWatched: 0 };
      item.seasons.push(target);
    } else if (seasonIsDone(target)) {
      const index = item.seasons.indexOf(target);
      const ordered = item.seasons.slice(index + 1).concat(item.seasons.slice(0, index));
      target = ordered.find((season) => !seasonIsDone(season)) || null;
    }
    if (!target) {
      showToast('Все серии уже отмечены', 'info');
      return;
    }

    const snapshot = {
      seasons: item.seasons.map((season) => ({ ...season })),
      activeSeason: item.activeSeason,
      status: item.status
    };

    target.episodesWatched += 1;
    if (target.episodesTotal > 0) target.episodesWatched = Math.min(target.episodesWatched, target.episodesTotal);
    item.activeSeason = target.number;
    item.updatedAt = Date.now();

    const completedAll = allSeasonsComplete(item);
    if (item.status === 'watching' && completedAll) item.status = 'watched';

    persist();
    render();

    const targetDone = seasonIsDone(target);
    const nextIncomplete = item.seasons
      .filter((season) => !seasonIsDone(season))
      .sort((a, b) => a.number - b.number)[0];

    let message;
    if (item.status === 'watched' && completedAll) {
      message = 'Все сезоны просмотрены — тайтл перенесён в «Просмотрено»';
    } else if (targetDone) {
      message = nextIncomplete && item.seasons.length > 1
        ? `Сезон ${target.number} просмотрен · дальше — сезон ${nextIncomplete.number}`
        : `Сезон ${target.number} просмотрен полностью`;
    } else if (target.episodesTotal > 0) {
      message = `Сезон ${target.number}: ${target.episodesWatched} из ${target.episodesTotal} ${episodesWord(target.episodesTotal)}`;
    } else {
      message = `Отмечено серий: ${target.episodesWatched}`;
    }

    showToast(message, 'success', {
      actionLabel: 'Отменить',
      onAction: () => {
        const current = state.items.find((entry) => entry.id === id);
        if (!current) return;
        current.seasons = snapshot.seasons.map((season) => ({ ...season }));
        current.activeSeason = snapshot.activeSeason;
        current.status = snapshot.status;
        current.updatedAt = Date.now();
        persist();
        render();
        showToast('Отметка отменена');
      }
    });
  }

  // ===== Меню «Ещё» =====

  function setMenuOpen(open) {
    el.moreMenu.hidden = !open;
    el.moreBtn.setAttribute('aria-expanded', String(open));
  }

  function closeMenu() {
    if (!el.moreMenu.hidden) setMenuOpen(false);
  }

  function resetAllFilters() {
    state.search = '';
    state.type = 'all';
    state.genre = 'all';
    state.favoriteOnly = false;
    el.search.value = '';
    render();
  }

  function syncModalOpenClass() {
    const anyOpen = $$('dialog[open]').length > 0;
    document.body.classList.toggle('modal-open', anyOpen);
  }

  // ===== Обработчики =====

  function bindStaticEvents() {
    $$('[data-status-filter]').forEach((button) => {
      button.addEventListener('click', () => {
        state.status = button.dataset.statusFilter;
        render();
      });
    });

    $$('[data-type-filter]').forEach((button) => {
      button.addEventListener('click', () => {
        state.type = button.dataset.typeFilter;
        render();
      });
    });

    $$('[data-view]').forEach((button) => {
      button.addEventListener('click', () => {
        state.view = button.dataset.view === 'list' ? 'list' : 'grid';
        savePrefs();
        render();
      });
    });

    el.search.addEventListener('input', () => {
      state.search = el.search.value;
      render();
    });

    el.search.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && el.search.value) {
        event.preventDefault();
        state.search = '';
        el.search.value = '';
        render();
      }
      if (event.key === 'Escape') el.search.blur();
    });

    el.sort.addEventListener('change', () => {
      state.sort = SORT_OPTIONS.has(el.sort.value) ? el.sort.value : 'added';
      savePrefs();
      render();
    });

    el.genreFilter.addEventListener('change', () => {
      state.genre = el.genreFilter.value || 'all';
      render();
    });

    el.favoriteFilter.addEventListener('click', () => {
      state.favoriteOnly = !state.favoriteOnly;
      render();
    });

    el.resetFilters.addEventListener('click', resetAllFilters);

    el.addBtn.addEventListener('click', () => openModal(null));
    el.randomBtn.addEventListener('click', openRandom);

    el.emptyAction.addEventListener('click', () => {
      if (el.empty.dataset.mode === 'reset') {
        resetAllFilters();
        window.setTimeout(() => el.search.focus(), 60);
      } else {
        openModal(null);
      }
    });

    el.emptyTextImport.addEventListener('click', openTextImport);

    el.grid.addEventListener('click', (event) => {
      const card = event.target.closest('.card');
      if (!card) return;
      const action = event.target.closest('[data-action]');
      if (action) {
        const id = card.dataset.id;
        const name = action.dataset.action;
        if (name === 'edit' || name === 'open') openModal(id);
        else if (name === 'watch') { const item = state.items.find((entry) => entry.id === id); if (item) openWatchDialog(item); }
        else if (name === 'delete') deleteItem(id);
        else if (name === 'episode') incrementEpisode(id);
        else if (name === 'favorite') toggleFavorite(id);
        else if (name === 'season') selectSeason(id, Number(action.dataset.season));
        else if (name === 'genre') {
          state.genre = action.dataset.genre || 'all';
          render();
        }
        return;
      }
      openModal(card.dataset.id);
    });

    el.themeToggle.addEventListener('click', () => {
      applyTheme(currentTheme() === 'light' ? 'dark' : 'light');
    });

    el.moreBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      setMenuOpen(el.moreMenu.hidden);
    });

    el.moreMenu.addEventListener('click', (event) => {
      event.stopPropagation();
      const action = event.target.closest('[data-menu-action]');
      if (!action) return;
      closeMenu();
      const name = action.dataset.menuAction;
      if (name === 'export') exportData();
      else if (name === 'import') el.importInput.click();
      else if (name === 'text-import') openTextImport();
      else if (name === 'stats') openStats();
      else if (name === 'watch-settings') openWatchDialog(null);
      else if (name === 'random') openRandom();
      else if (name === 'sync') openSyncSetup();
    });

    document.addEventListener('click', (event) => {
      if (!event.target.closest('.menu-wrap')) closeMenu();
    });

    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        el.search.focus();
        el.search.select();
        return;
      }

      if (event.key === '/' && !typing && !el.dialog.open) {
        event.preventDefault();
        el.search.focus();
        return;
      }

      if (event.key === 'Escape') closeMenu();
    });

    el.toastClose.addEventListener('click', hideToast);
    el.toastAction.addEventListener('click', () => {
      const action = state.toastActionHandler;
      hideToast();
      if (action) action();
    });

    el.backupNow.addEventListener('click', () => exportData());
    el.backupLater.addEventListener('click', () => {
      const meta = loadBackupMeta();
      meta.snoozedUntil = Date.now() + BACKUP_SNOOZE_DAYS * DAY_MS;
      saveBackupMeta(meta);
      renderBackupBanner();
    });
  }

  // ===== Форма =====

  function buildGenreChips() {
    el.genreChips.innerHTML = GENRES
      .map((genre) => `<button type="button" class="genre-chip" data-genre="${esc(genre)}">${esc(genre)}</button>`)
      .join('');
  }

  function setSegmentedValue(container, value) {
    $$('.seg-btn', container).forEach((button) => {
      const active = button.dataset.value === value;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function getSegmentedValue(container) {
    const active = $('.seg-btn.is-active', container);
    return active ? active.dataset.value : '';
  }

  function setRatingUI(value) {
    const rating = clampInt(value, 0, 10, 0);
    el.fRating.value = String(rating);
    el.fRating.style.setProperty('--val', String(rating * 10));
    el.ratingValue.textContent = rating ? `${rating} / 10` : 'Без оценки';
  }

  function syncGenreChips() {
    const selected = new Set(parseGenreInput(el.fGenres.value).map((genre) => genre.toLowerCase()));
    $$('.genre-chip', el.genreChips).forEach((chip) => {
      chip.classList.toggle('is-active', selected.has(chip.dataset.genre.toLowerCase()));
    });
  }

  function clearTitleError() {
    el.titleError.hidden = true;
    el.fTitle.removeAttribute('aria-invalid');
  }

  function updateSeasonsSummary() {
    const count = state.formSeasons.length;
    const total = state.formSeasons.reduce((sum, season) => sum + clampInt(season.episodesTotal, 0, 9999, 0), 0);
    el.seasonsSummary.textContent = count
      ? `${count} ${seasonsWord(count)}${total ? ` · ${total} ${episodesWord(total)}` : ''}`
      : `0 ${seasonsWord(0)}`;
  }

  function nextSeasonNumber() {
    if (!state.formSeasons.length) return 1;
    return Math.max(...state.formSeasons.map((season) => season.number)) + 1;
  }

  function renderSeasonEditor(focusIndex = -1) {
    const episodic = TYPES[state.formType].episodic;
    el.seasonsField.hidden = !episodic;
    if (!episodic) return;

    if (!state.formSeasons.length) {
      el.seasonEditor.innerHTML = '<div class="season-empty">Сезонов пока нет. Добавьте первый — или отмечайте серии прямо на карточке.</div>';
      updateSeasonsSummary();
      return;
    }

    el.seasonEditor.innerHTML = state.formSeasons.map((season, index) => `<div class="season-row" data-season-index="${index}">
      <div class="season-row-head">
        <span class="season-num">Сезон ${season.number}</span>
        <button type="button" class="season-remove" data-remove-season="${index}" title="Удалить сезон" aria-label="Удалить сезон ${season.number}">${ico('close')}</button>
      </div>
      <div class="season-inputs">
        <label class="season-cell">Всего серий
          <input class="text-input season-total" type="number" min="0" max="9999" inputmode="numeric" placeholder="12" value="${season.episodesTotal ? esc(season.episodesTotal) : ''}" data-season-index="${index}" data-season-field="episodesTotal">
        </label>
        <label class="season-cell">Просмотрено
          <input class="text-input season-watched" type="number" min="0" max="9999" inputmode="numeric" placeholder="0" value="${season.episodesWatched ? esc(season.episodesWatched) : ''}" data-season-index="${index}" data-season-field="episodesWatched">
        </label>
      </div>
    </div>`).join('');
    updateSeasonsSummary();

    if (focusIndex >= 0) {
      const input = el.seasonEditor.querySelector(`.season-row[data-season-index="${focusIndex}"] .season-total`);
      if (input) input.focus();
    }
  }

  function resetAutofillUI() {
    state.autofillToken += 1;
    state.autofillResult = null;
    state.autofillLoading = false;
    el.autofillResult.hidden = true;
    el.autofillResult.innerHTML = '';
    el.autofillBtn.disabled = false;
    el.autofillBtn.classList.remove('is-loading');
    const label = el.autofillBtn.querySelector('span');
    if (label) label.textContent = 'Найти данные';
    el.autofillHint.textContent = 'AniList · TVMaze · iTunes';
  }

  function openModal(id = null) {
    const item = id ? state.items.find((entry) => entry.id === id) : null;
    if (id && !item) return;

    state.editingId = item ? item.id : null;
    state.formType = item ? item.type : state.type !== 'all' ? state.type : 'series';
    state.formStatus = item ? item.status : state.status !== 'all' ? state.status : 'want';

    el.form.reset();
    state.formSeasons = item
      ? item.seasons.map((season) => ({ ...season }))
      : TYPES[state.formType].episodic
        ? [{ number: 1, episodesTotal: 0, episodesWatched: 0 }]
        : [];

    el.fTitle.value = item ? item.title : '';
    el.fYear.value = item && item.year ? String(item.year) : '';
    el.fGenres.value = item ? item.genres.join(', ') : '';
    el.fPoster.value = item ? item.poster : '';
    el.fNotes.value = item ? item.notes : '';
    el.fFavorite.checked = item ? item.favorite : false;
    clearTitleError();
    setSegmentedValue(el.typeSeg, state.formType);
    setSegmentedValue(el.statusSeg, state.formStatus);
    setRatingUI(item ? item.rating : 0);
    renderSeasonEditor();
    resetAutofillUI();
    el.modalEyebrow.textContent = item ? 'Редактировать тайтл' : 'Новый тайтл';
    el.modalTitle.textContent = item ? 'Настройки тайтла' : 'Добавить на полку';
    el.saveBtn.textContent = item ? 'Сохранить' : 'Добавить';
    el.deleteItemBtn.hidden = !item;
    el.watchItemAction.hidden = !item;
    syncGenreChips();
    el.modalBody.scrollTop = 0;

    if (!el.dialog.open) el.dialog.showModal();
    document.body.classList.add('modal-open');
    window.setTimeout(() => {
      el.fTitle.focus();
      if (item) el.fTitle.select();
    }, 50);
  }

  function closeModal() {
    if (el.dialog.open) el.dialog.close();
  }

  function handleSubmit(event) {
    event.preventDefault();

    const title = el.fTitle.value.trim();
    if (!title) {
      el.titleError.hidden = false;
      el.fTitle.setAttribute('aria-invalid', 'true');
      el.fTitle.focus();
      return;
    }

    const type = getSegmentedValue(el.typeSeg) || 'series';
    const status = getSegmentedValue(el.statusSeg) || 'want';
    const episodic = TYPES[type].episodic;

    let seasons = [];
    if (episodic) {
      seasons = state.formSeasons.map((season, index) => {
        const number = clampInt(season.number, 1, 99, index + 1);
        const total = clampInt(season.episodesTotal, 0, 9999, 0);
        let watched = clampInt(season.episodesWatched, 0, 9999, 0);
        if (total > 0) watched = Math.min(watched, total);
        return { number, episodesTotal: total, episodesWatched: watched };
      });
      if (seasons.length === 1 && seasons[0].episodesTotal === 0 && seasons[0].episodesWatched === 0) {
        seasons = [];
      }
    }

    const existing = state.editingId
      ? state.items.find((item) => item.id === state.editingId)
      : null;
    const preferredActive = existing ? existing.activeSeason : 0;
    const activeSeason = seasons.some((season) => season.number === preferredActive)
      ? preferredActive
      : seasons[0]
        ? seasons[0].number
        : 1;

    const data = {
      title,
      type,
      status,
      rating: clampInt(el.fRating.value, 0, 10, 0),
      year: parseYear(el.fYear.value),
      genres: parseGenreInput(el.fGenres.value),
      poster: el.fPoster.value.trim().slice(0, 2000),
      notes: el.fNotes.value.trim().slice(0, 1000),
      favorite: el.fFavorite.checked,
      seasons,
      activeSeason
    };

    const now = Date.now();
    if (existing) {
      Object.assign(existing, data, { updatedAt: now });
      state.highlightId = existing.id;
      persist();
      closeModal();
      render();
      showToast('Изменения сохранены');
    } else {
      const item = { id: uid(), ...data, createdAt: now, updatedAt: now };
      state.items.push(item);
      state.highlightId = item.id;
      persist();
      closeModal();
      render();
      showToast('Тайтл добавлен на полку');
    }
  }

  function bindModalEvents() {
    el.closeModalBtn.addEventListener('click', closeModal);
    el.cancelBtn.addEventListener('click', closeModal);

    el.dialog.addEventListener('click', (event) => {
      if (event.target === el.dialog) closeModal();
    });

    el.dialog.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      state.editingId = null;
      state.autofillToken += 1;
    });

    el.form.addEventListener('submit', handleSubmit);
    el.fTitle.addEventListener('input', clearTitleError);

    el.typeSeg.addEventListener('click', (event) => {
      const button = event.target.closest('.seg-btn');
      if (!button) return;
      state.formType = button.dataset.value;
      setSegmentedValue(el.typeSeg, state.formType);
      if (TYPES[state.formType].episodic && !state.formSeasons.length) {
        state.formSeasons = [{ number: 1, episodesTotal: 0, episodesWatched: 0 }];
      }
      renderSeasonEditor();
    });

    el.statusSeg.addEventListener('click', (event) => {
      const button = event.target.closest('.seg-btn');
      if (!button) return;
      state.formStatus = button.dataset.value;
      setSegmentedValue(el.statusSeg, state.formStatus);
    });

    el.fRating.addEventListener('input', () => setRatingUI(el.fRating.value));
    el.fGenres.addEventListener('input', syncGenreChips);

    el.genreChips.addEventListener('click', (event) => {
      const chip = event.target.closest('.genre-chip');
      if (!chip) return;
      const genre = chip.dataset.genre;
      const selected = parseGenreInput(el.fGenres.value);
      const index = selected.findIndex((entry) => entry.toLowerCase() === genre.toLowerCase());
      if (index >= 0) selected.splice(index, 1);
      else selected.push(genre);
      el.fGenres.value = selected.join(', ');
      syncGenreChips();
    });

    el.seasonEditor.addEventListener('input', (event) => {
      const input = event.target.closest('[data-season-field]');
      if (!input) return;
      const index = Number(input.dataset.seasonIndex);
      const field = input.dataset.seasonField;
      const season = state.formSeasons[index];
      if (!season || !field) return;
      season[field] = clampInt(input.value, 0, 9999, 0);
      updateSeasonsSummary();
    });

    el.seasonEditor.addEventListener('click', (event) => {
      const button = event.target.closest('[data-remove-season]');
      if (!button) return;
      state.formSeasons.splice(Number(button.dataset.removeSeason), 1);
      renderSeasonEditor();
    });

    el.addSeasonBtn.addEventListener('click', () => {
      state.formSeasons.push({ number: nextSeasonNumber(), episodesTotal: 0, episodesWatched: 0 });
      renderSeasonEditor(state.formSeasons.length - 1);
    });

    el.deleteItemBtn.addEventListener('click', () => {
      if (state.editingId) deleteItem(state.editingId, true);
    });

    el.openWatchFromModalBtn.addEventListener('click', () => {
      const item = state.items.find((entry) => entry.id === state.editingId);
      if (item) openWatchDialog(item);
    });
  }

  // ===== Автозаполнение по названию =====

  async function fetchJsonOnce(url, options) {
    const controller = new AbortController();
    // Дольше, чем тайм-аут встроенного Windows-прокси (12 секунд),
    // чтобы браузер не отменял запрос одновременно с ответом прокси.
    const timer = window.setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: { Accept: 'application/json', ...(options.headers || {}) }
      });
      if (!response.ok) {
        let message = `HTTP ${response.status}`;
        try {
          const payload = await response.clone().json();
          if (payload && (payload.status_message || payload.message)) message += ': ' + (payload.status_message || payload.message);
        } catch (error) {}
        throw new Error(message);
      }
      return await response.json();
    } finally {
      window.clearTimeout(timer);
    }
  }

  function hasWindowsDesktopProxy() {
    return location.protocol === 'http:'
      && (location.hostname === '127.0.0.1' || location.hostname === 'localhost')
      && location.port === '8746';
  }

  function posterDisplayUrl(url) {
    const value = String(url || '').trim();
    if (!value || !hasWindowsDesktopProxy()) return value;
    try {
      const target = new URL(value, location.href);
      if (target.protocol !== 'http:' && target.protocol !== 'https:') return value;
      if (target.origin === location.origin) return value;
      // Загружаем постер через тот же локальный прокси, что и метаданные.
      // Это помогает, когда WebView2 не может напрямую открыть CDN изображений.
      return '/__proxy?url=' + encodeURIComponent(target.href);
    } catch (error) {
      return value;
    }
  }

  function bindPosterImage(image) {
    if (!image) return;
    image.addEventListener('error', () => {
      const direct = image.dataset.directSrc;
      if (direct && !image.dataset.directFallback) {
        try {
          const directUrl = new URL(direct, location.href).href;
          if (image.src !== directUrl) {
            image.dataset.directFallback = '1';
            image.src = directUrl;
            return;
          }
        } catch (error) {
          /* Некорректная ссылка — удаляем сломанное изображение ниже. */
        }
      }
      image.remove();
    });
  }

  async function fetchJson(url, options = {}) {
    // POST-запросы не проксируем: поиск постеров использует только GET.
    if (options && String(options.method || 'GET').toUpperCase() !== 'GET') {
      return fetchJsonOnce(url, options);
    }

    const localProxy = '/__proxy?url=' + encodeURIComponent(url);
    const publicProxy = 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url);
    // В Windows сначала используем встроенный прокси: он снимает CORS-ограничения
    // WebView2. В остальных версиях сначала пробуем прямой запрос.
    const candidates = hasWindowsDesktopProxy()
      ? [localProxy, url, publicProxy]
      : [url, publicProxy];

    let lastError = null;
    for (const candidate of candidates) {
      try {
        return await fetchJsonOnce(candidate, options);
      } catch (error) {
        // Переходим к следующему маршруту и при CORS/тайм-ауте, и при HTTP 4xx/5xx.
        lastError = error;
      }
    }
    throw lastError || new Error('Не удалось получить ответ от сервиса поиска.');
  }

  async function searchAniList(title) {
    const query = 'query ($search: String) { Page(page: 1, perPage: 5) { media(search: $search, type: ANIME, isAdult: false, sort: SEARCH_MATCH) { id title { romaji english native } startDate { year } genres episodes coverImage { large } } } }';
    const url = 'https://graphql.anilist.co?query=' + encodeURIComponent(query) + '&variables=' + encodeURIComponent(JSON.stringify({ search: title }));
    const data = await fetchJson(url);
    const mediaList = data && data.data && data.data.Page && Array.isArray(data.data.Page.media)
      ? data.data.Page.media
      : [];
    const media = mediaList.find((entry) => entry && entry.coverImage && entry.coverImage.large) || mediaList[0];
    if (!media) return null;
    const foundTitle = (media.title && (media.title.english || media.title.romaji || media.title.native)) || title;
    const episodes = clampInt(media.episodes, 0, 9999, 0);
    return {
      source: 'AniList',
      title: foundTitle,
      type: 'anime',
      year: media.startDate ? parseYear(media.startDate.year) : '',
      genres: translateGenres(media.genres),
      poster: media.coverImage ? media.coverImage.large || '' : '',
      seasons: episodes ? [{ number: 1, episodesTotal: episodes, episodesWatched: 0 }] : [],
      episodesTotal: episodes
    };
  }

  async function searchTvmaze(title) {
    const search = await fetchJson('https://api.tvmaze.com/search/shows?q=' + encodeURIComponent(title));
    const shows = Array.isArray(search) ? search.map((entry) => entry && entry.show).filter(Boolean) : [];
    const show = shows.find((entry) => entry.image && (entry.image.original || entry.image.medium)) || shows[0];
    if (!show) return null;

    let seasons = [];
    try {
      const rawSeasons = await fetchJson(`https://api.tvmaze.com/shows/${show.id}/seasons`);
      if (Array.isArray(rawSeasons)) {
        seasons = rawSeasons
          .filter((season) => Number(season.number) > 0)
          .map((season) => ({
            number: clampInt(season.number, 1, 99, 1),
            episodesTotal: clampInt(season.episodeOrder, 0, 9999, 0),
            episodesWatched: 0
          }))
          .sort((a, b) => a.number - b.number);
      }
    } catch (error) {
      seasons = [];
    }

    return {
      source: 'TVMaze',
      title: show.name || title,
      type: 'series',
      year: show.premiered ? parseYear(show.premiered.slice(0, 4)) : '',
      genres: translateGenres(show.genres),
      poster: show.image ? show.image.original || show.image.medium || '' : '',
      seasons,
      episodesTotal: seasons.reduce((sum, season) => sum + season.episodesTotal, 0)
    };
  }

  async function searchItunes(title) {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=movie&entity=movie&limit=5`;
    const data = await fetchJson(url);
    const results = data && Array.isArray(data.results)
      ? data.results.filter((entry) => entry && (entry.trackName || entry.collectionName))
      : [];
    const result = results.find((entry) => entry.artworkUrl100) || results[0];
    if (!result) return null;
    return {
      source: 'iTunes',
      title: result.trackName || result.collectionName || title,
      type: 'movie',
      year: result.releaseDate ? parseYear(result.releaseDate.slice(0, 4)) : '',
      genres: translateGenres(result.primaryGenreName ? [result.primaryGenreName] : []),
      poster: result.artworkUrl100 ? String(result.artworkUrl100).replace(/100x100bb/, '600x600bb') : '',
      seasons: [],
      episodesTotal: 0
    };
  }

  async function findMetadata(title, type) {
    const sources = type === 'anime'
      ? [searchAniList, searchTvmaze]
      : type === 'series'
        ? [searchTvmaze]
        : [searchItunes];
    let firstError = null;
    let firstResult = null;
    let succeeded = false;
    for (const source of sources) {
      try {
        const result = await source(title);
        succeeded = true;
        if (!result) continue;
        // Если первый каталог нашёл карточку без изображения, проверяем следующий.
        if (result.poster) return result;
        if (!firstResult) firstResult = result;
      } catch (error) {
        if (!firstError) firstError = error;
      }
    }
    if (firstResult) return firstResult;
    if (!succeeded && firstError) throw firstError;
    return null;
  }

  // Автоподгрузка постеров для тайтлов без постера: ищем тайтл по названию
  // в AniList/TVMaze/iTunes и заполняем пустое поле poster.

  let postersFilling = false;

  async function autoFillPosters() {
    if (postersFilling) return;
    postersFilling = true;
    try {
      const pending = state.items.filter((item) => !item.poster);
      let filled = 0;
      let failed = 0;
      if (pending.length) {
        for (const item of pending) {
          try {
            const result = await findMetadata(item.title, item.type);
            if (result && result.poster) {
              item.poster = result.poster;
              item.updatedAt = Date.now();
              filled += 1;
            }
          } catch (error) {
            failed += 1;
          }
        }
        persist();
        render();
        if (filled === 0 && failed > 0) {
          showToast('Не удалось подключиться к каталогам постеров. Проверьте интернет и повторите поиск.', 'error');
        }
      }
    } finally {
      postersFilling = false;
    }
  }

  function setAutofillLoading(loading) {
    state.autofillLoading = loading;
    el.autofillBtn.disabled = loading;
    el.autofillBtn.classList.toggle('is-loading', loading);
    const label = el.autofillBtn.querySelector('span');
    if (label) label.textContent = loading ? 'Ищу…' : 'Найти данные';
  }

  function renderAutofillResult(result) {
    state.autofillResult = result;
    const [hue1, hue2] = titleHues(result.title || el.fTitle.value);
    const genres = result.genres && result.genres.length ? result.genres.join(', ') : 'жанры не найдены';
    const seasonText = result.seasons && result.seasons.length
      ? `${result.seasons.length} ${seasonsWord(result.seasons.length)}`
      : result.episodesTotal
        ? `${result.episodesTotal} ${episodesWord(result.episodesTotal)}`
        : '';
    const details = [result.year, genres, seasonText].filter(Boolean).join(' · ');
    const poster = result.poster
      ? `<img src="${esc(posterDisplayUrl(result.poster))}" data-direct-src="${esc(result.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
      : `<span aria-hidden="true">${esc(titleInitial(result.title || el.fTitle.value))}</span>`;

    el.autofillResult.innerHTML = `<div class="autofill-poster" style="--h1:${hue1};--h2:${hue2}">${poster}</div>
      <div class="autofill-info">
        <strong>${esc(result.title)}</strong>
        <span>${esc(result.source)}${details ? ' · ' + esc(details) : ''}</span>
      </div>
      <button type="button" class="btn btn-primary autofill-apply" data-autofill-apply>Заполнить</button>`;
    el.autofillResult.hidden = false;

    bindPosterImage(el.autofillResult.querySelector('.autofill-poster img'));
  }

  function applyAutofill() {
    const result = state.autofillResult;
    if (!result) return;
    let changed = 0;

    if (result.year && !el.fYear.value.trim()) {
      el.fYear.value = String(result.year);
      changed += 1;
    }

    if (result.genres && result.genres.length) {
      const before = parseGenreInput(el.fGenres.value);
      const merged = normalizeGenres(before.concat(result.genres));
      if (merged.length !== before.length) {
        el.fGenres.value = merged.join(', ');
        syncGenreChips();
        changed += 1;
      }
    }

    if (result.poster && !el.fPoster.value.trim()) {
      el.fPoster.value = result.poster;
      changed += 1;
    }

    const type = getSegmentedValue(el.typeSeg) || 'series';
    if (TYPES[type].episodic && result.seasons && result.seasons.length) {
      const hasData = state.formSeasons.some((season) => season.episodesTotal > 0 || season.episodesWatched > 0);
      if (!hasData) {
        state.formSeasons = result.seasons.map((season) => ({ ...season }));
        renderSeasonEditor();
        changed += 1;
      }
    }

    if (changed) {
      showToast(`Данные из ${result.source} заполнены`);
    } else {
      showToast('Поля уже заполнены — можно поправить вручную', 'info');
    }

    const applyBtn = el.autofillResult.querySelector('[data-autofill-apply]');
    if (applyBtn) {
      applyBtn.textContent = 'Заполнено';
      applyBtn.disabled = true;
    }
  }

  async function autofillMetadata() {
    const title = el.fTitle.value.trim();
    if (!title) {
      el.titleError.hidden = false;
      el.fTitle.setAttribute('aria-invalid', 'true');
      el.fTitle.focus();
      return;
    }
    if (state.autofillLoading) return;

    const token = ++state.autofillToken;
    const type = getSegmentedValue(el.typeSeg) || 'series';
    state.autofillLoading = true;
    state.autofillResult = null;
    el.autofillResult.hidden = true;
    el.autofillResult.innerHTML = '';
    setAutofillLoading(true);
    el.autofillHint.textContent = 'Запрашиваю данные…';

    try {
      const result = await findMetadata(title, type);
      if (token !== state.autofillToken) return;
      if (!result) {
        el.autofillHint.textContent = 'Ничего не нашлось — заполните вручную.';
        showToast('По названию ничего не нашлось. Заполните поля вручную.', 'info');
        return;
      }
      renderAutofillResult(result);
      el.autofillHint.textContent = `Найдено в ${result.source}. Проверьте данные.`;
    } catch (error) {
      if (token !== state.autofillToken) return;
      const reason = error && error.message ? String(error.message).slice(0, 90) : 'ошибка сети';
      el.autofillHint.textContent = `Сервисы поиска недоступны (${reason}). Проверьте интернет и повторите попытку.`;
      showToast('Не удалось получить данные из интернета. Проверьте подключение.', 'error');
    } finally {
      if (token === state.autofillToken) setAutofillLoading(false);
    }
  }

  function bindAutofillEvents() {
    el.autofillBtn.addEventListener('click', autofillMetadata);
    el.autofillResult.addEventListener('click', (event) => {
      if (event.target.closest('[data-autofill-apply]')) applyAutofill();
    });
  }

  // ===== Что посмотреть? =====

  function fillRandomGenres() {
    const genres = Array.from(new Set(
      state.items
        .filter((item) => item.status === 'want')
        .flatMap((item) => item.genres)
    )).sort((a, b) => a.localeCompare(b, 'ru', { sensitivity: 'base' }));

    el.randomGenre.innerHTML = '<option value="all">Любой</option>' + genres
      .map((genre) => `<option value="${esc(genre)}">${esc(genre)}</option>`)
      .join('');
  }

  function renderRandomEmpty() {
    el.randomResult.innerHTML = '<div class="random-empty">В «Хочу посмотреть» пока нет подходящих тайтлов. Добавьте что-нибудь на полку — и кубик поможет выбрать.</div>';
    el.randomOpenBtn.disabled = true;
    el.randomRerollBtn.disabled = true;
    state.randomPickId = null;
  }

  function renderRandomResult(item) {
    const [hue1, hue2] = titleHues(item.title);
    const type = TYPES[item.type];
    const parts = [type.label, item.year].filter(Boolean);
    if (item.seasons.length) parts.push(seasonLabel(item.seasons.length));
    if (item.rating) parts.push(`★ ${item.rating}`);
    const poster = item.poster
      ? `<span aria-hidden="true">${esc(titleInitial(item.title))}</span><img src="${esc(posterDisplayUrl(item.poster))}" data-direct-src="${esc(item.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
      : `<span aria-hidden="true">${esc(titleInitial(item.title))}</span>`;
    const tags = item.genres.slice(0, 4)
      .map((genre) => `<span class="tag">${esc(genre)}</span>`)
      .join('');

    el.randomResult.innerHTML = `<div class="random-pick">
      <div class="random-poster" style="--h1:${hue1};--h2:${hue2}">${poster}</div>
      <div class="random-info">
        <span class="random-eyebrow">Случайный выбор</span>
        <h3>${esc(item.title)}</h3>
        <p class="random-meta">${esc(parts.join(' · '))}</p>
        ${tags ? `<div class="random-tags">${tags}</div>` : ''}
        ${item.notes ? `<p class="random-note">${esc(item.notes)}</p>` : ''}
      </div>
    </div>`;

    bindPosterImage(el.randomResult.querySelector('.random-poster img'));
    el.randomOpenBtn.disabled = false;
    el.randomRerollBtn.disabled = false;
  }

  function pickRandom(different = false) {
    const type = el.randomType.value;
    const genre = el.randomGenre.value;
    let pool = state.items.filter((item) => item.status === 'want');
    if (type !== 'all') pool = pool.filter((item) => item.type === type);
    if (genre !== 'all') pool = pool.filter((item) => item.genres.some((entry) => normalizeText(entry) === normalizeText(genre)));

    if (!pool.length) {
      renderRandomEmpty();
      return;
    }

    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (different && pool.length > 1 && pick.id === state.randomPickId) {
      const others = pool.filter((item) => item.id !== state.randomPickId);
      pick = others[Math.floor(Math.random() * others.length)];
    }
    state.randomPickId = pick.id;
    renderRandomResult(pick);
  }

  function openRandom() {
    fillRandomGenres();
    el.randomType.value = state.type !== 'all' ? state.type : 'all';
    let preferredGenre = null;
    if (state.genre !== 'all') {
      preferredGenre = Array.from(el.randomGenre.options)
        .find((option) => option.value !== 'all' && normalizeText(option.value) === normalizeText(state.genre));
    }
    el.randomGenre.value = preferredGenre ? preferredGenre.value : 'all';
    pickRandom();
    if (!el.randomDialog.open) el.randomDialog.showModal();
    syncModalOpenClass();
  }

  function bindRandomEvents() {
    el.closeRandomBtn.addEventListener('click', () => el.randomDialog.close());
    el.randomDialog.addEventListener('click', (event) => {
      if (event.target === el.randomDialog) el.randomDialog.close();
    });
    el.randomDialog.addEventListener('close', syncModalOpenClass);
    el.randomType.addEventListener('change', () => pickRandom());
    el.randomGenre.addEventListener('change', () => pickRandom());
    el.randomRerollBtn.addEventListener('click', () => pickRandom(true));
    el.randomOpenBtn.addEventListener('click', () => {
      const item = state.items.find((entry) => entry.id === state.randomPickId);
      if (!item) return;
      el.randomDialog.close();
      openModal(item.id);
    });
  }

  // ===== Статистика =====

  function buildStats() {
    const items = state.items;
    const total = items.length;
    const byStatus = { want: 0, watching: 0, watched: 0, dropped: 0 };
    for (const item of items) byStatus[item.status] += 1;

    const rated = items.filter((item) => item.rating > 0);
    const avg = rated.length
      ? (rated.reduce((sum, item) => sum + item.rating, 0) / rated.length).toFixed(1).replace('.', ',')
      : '—';

    const typeRows = Object.keys(TYPES)
      .map((key) => ({ key, label: TYPES[key].plural, count: items.filter((item) => item.type === key).length }))
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count);

    const genreMap = new Map();
    for (const item of items) {
      for (const genre of item.genres) {
        const key = genre.toLowerCase();
        const entry = genreMap.get(key) || { name: genre, count: 0 };
        entry.count += 1;
        genreMap.set(key, entry);
      }
    }
    const topGenres = Array.from(genreMap.values())
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru', { sensitivity: 'base' }))
      .slice(0, 6);

    const episodicItems = items.filter((item) => TYPES[item.type].episodic);
    let episodesTotal = 0;
    let episodesWatched = 0;
    let seasonsCount = 0;
    for (const item of episodicItems) {
      seasonsCount += item.seasons.length;
      for (const season of item.seasons) {
        const seasonTotal = Math.max(season.episodesTotal, season.episodesWatched);
        episodesTotal += seasonTotal;
        episodesWatched += Math.min(season.episodesWatched, seasonTotal);
      }
    }

    return {
      total,
      byStatus,
      avg,
      ratedCount: rated.length,
      favoriteCount: items.filter((item) => item.favorite).length,
      typeRows,
      topGenres,
      seasonsCount,
      episodicCount: episodicItems.length,
      episodesTotal,
      episodesWatched,
      episodePercent: episodesTotal > 0 ? Math.round((episodesWatched / episodesTotal) * 100) : 0
    };
  }

  function renderStats() {
    const stats = buildStats();
    if (!stats.total) {
      el.statsBody.innerHTML = '<div class="stats-empty">Добавьте первые тайтлы — и здесь появится статистика: сколько просмотрено, любимые жанры и средняя оценка.</div>';
      return;
    }

    const statusRows = ['want', 'watching', 'watched', 'dropped'].map((key) => {
      const status = STATUSES[key];
      return `<div class="stats-status">
        <b>${stats.byStatus[key]}</b>
        <span><span class="status-dot" style="--dot:${status.color}"></span>${esc(status.short)}</span>
      </div>`;
    }).join('');

    const typeBars = stats.typeRows.map((row) => {
      const percent = Math.round((row.count / stats.total) * 100);
      return `<div class="stats-bar-row">
        <span>${esc(row.label)}</span>
        <span class="stats-bar-track"><span style="width:${percent}%"></span></span>
        <b>${row.count}</b>
      </div>`;
    }).join('');

    const genreTags = stats.topGenres.length
      ? stats.topGenres.map((genre) => `<span class="stats-genre">${esc(genre.name)} <b>${genre.count}</b></span>`).join('')
      : '<span class="hint">Пока нет жанров — добавьте их при редактировании.</span>';

    const episodesSection = stats.episodesTotal > 0
      ? `<section class="stats-section">
          <h3>Серии</h3>
          <div class="stats-episode-line"><span>Просмотрено ${stats.episodesWatched} из ${stats.episodesTotal} ${episodesWord(stats.episodesTotal)}</span><b>${stats.episodePercent}%</b></div>
          <div class="stats-bar-track"><span style="width:${stats.episodePercent}%"></span></div>
        </section>`
      : '';

    el.statsBody.innerHTML = `<div class="stats-hero">
        <div class="stats-big"><b>${stats.total}</b><span>${titlesWord(stats.total)} на полке</span></div>
        <div class="stats-hero-side">
          <div class="stats-mini"><b>${stats.byStatus.watched}</b><span>просмотрено</span></div>
          <div class="stats-mini"><b>${stats.avg}</b><span>средняя оценка${stats.ratedCount ? ` · ${stats.ratedCount}` : ''}</span></div>
          <div class="stats-mini"><b>${stats.favoriteCount}</b><span>в избранном</span></div>
          <div class="stats-mini"><b>${stats.seasonsCount}</b><span>${seasonsWord(stats.seasonsCount)} в коллекции</span></div>
        </div>
      </div>
      <div class="stats-status-row">${statusRows}</div>
      <section class="stats-section">
        <h3>Типы</h3>
        <div class="stats-bars">${typeBars}</div>
      </section>
      <section class="stats-section">
        <h3>Любимые жанры</h3>
        <div class="stats-genres">${genreTags}</div>
      </section>
      ${episodesSection}`;
  }

  function openStats() {
    renderStats();
    if (!el.statsDialog.open) el.statsDialog.showModal();
    syncModalOpenClass();
  }

  function bindStatsEvents() {
    el.closeStatsBtn.addEventListener('click', () => el.statsDialog.close());
    el.statsDialog.addEventListener('click', (event) => {
      if (event.target === el.statsDialog) el.statsDialog.close();
    });
    el.statsDialog.addEventListener('close', syncModalOpenClass);
  }

  // ===== Импорт из текста =====

  function typeFromWord(word) {
    const value = String(word).toLowerCase();
    if (value.startsWith('аниме') || value.startsWith('мультсериал')) return 'anime';
    if (value.startsWith('сериал') || value.startsWith('дорама')) return 'series';
    if (value.startsWith('фильм') || value.startsWith('мультфильм')) return 'movie';
    return null;
  }

  function statusFromWord(word) {
    const value = String(word).toLowerCase();
    if (/хочу|планирую/.test(value)) return 'want';
    if (/смотрю/.test(value)) return 'watching';
    if (/просмотр|посмотрел/.test(value)) return 'watched';
    if (/брошен|бросил/.test(value)) return 'dropped';
    return '';
  }

  function detectHeader(line) {
    const trimmed = line.trim().replace(/\s+/g, ' ');
    if (!trimmed) return null;
    const endsColon = /:$/.test(trimmed);
    const body = trimmed.replace(/:$/, '').trim();
    if (!body) return null;
    const lower = body.toLowerCase().replace(/ё/g, 'е').replace(/[-–—]/g, ' ');
    const words = lower.split(/[\s,.;/]+/).filter(Boolean);
    const looksLikeHeader = endsColon || (words.length > 0 && words.length <= 5 && words.every((word) => HEADER_WORDS.has(word)));
    if (!looksLikeHeader) return null;

    let type = null;
    for (const [typeKey, regex] of TYPE_WORDS) {
      if (regex.test(lower)) {
        type = typeKey;
        break;
      }
    }
    let status = '';
    if (/хочу|планирую|планах/.test(lower)) status = 'want';
    else if (/смотрю/.test(lower)) status = 'watching';
    else if (/просмотрено|просмотренн/.test(lower)) status = 'watched';
    else if (/брошено|брошенн/.test(lower)) status = 'dropped';

    if (!type && !status) return endsColon ? { skip: true } : null;
    return { type, status };
  }

  function parseTextLine(line, inheritedType, inheritedStatus, defaultType) {
    let text = line.trim();
    text = text.replace(/^[\s>*•·‣▪◦-]+/, '');
    text = text.replace(/^\d{1,3}[.)]\s+/, '');
    text = text.replace(/^\[[ x×✓]\]\s*/i, '');

    let status = inheritedStatus || '';
    const statusMatch = text.match(/^(хочу посмотреть|смотрю|просмотрено|посмотрел[аи]?|брошено|бросил[а]?)\s*[:—–-]\s+/i);
    if (statusMatch) {
      status = statusFromWord(statusMatch[1]) || status;
      text = text.slice(statusMatch[0].length);
    }

    let explicitType = null;
    text = text.replace(/[([{]\s*(аниме|сериал|фильм|мультфильм|мультсериал|дорама)\s*[)\]}]/gi, (match, word) => {
      explicitType = typeFromWord(word) || explicitType;
      return ' ';
    });
    const typePrefix = text.match(/^(аниме|сериал|фильм)\s*[:—–-]\s+/i);
    if (typePrefix) {
      explicitType = typeFromWord(typePrefix[1]) || explicitType;
      text = text.slice(typePrefix[0].length);
    }

    let year = '';
    const yearPatterns = [
      /[([{]\s*((?:18|19|20)\d{2})\s*[)\]}]/,
      /[,\s—–-]\s*((?:18|19|20)\d{2})\s*(?:г\.?|год[ау]?)?\s*$/i
    ];
    for (const pattern of yearPatterns) {
      const match = text.match(pattern);
      if (!match) continue;
      year = parseYear(match[1]);
      text = text.replace(match[0], ' ');
      if (year) break;
    }

    let rating = 0;
    const ratingPatterns = [
      /(?:оценка|рейтинг|rating)\s*[:—–-]?\s*(\d{1,2}(?:[.,]\d)?)\s*(?:\/\s*10|из\s*10)?/i,
      /(\d{1,2}(?:[.,]\d)?)\s*(?:\/|из)\s*10\b/i,
      /[★⭐]\s*(\d{1,2}(?:[.,]\d)?)/,
      /[([{]\s*(\d{1,2}[.,]\d)\s*[)\]}]/
    ];
    for (const pattern of ratingPatterns) {
      const match = text.match(pattern);
      if (!match) continue;
      const value = Math.round(parseFloat(String(match[1]).replace(',', '.')));
      if (!Number.isFinite(value) || value < 1 || value > 10) continue;
      rating = value;
      text = text.replace(match[0], ' ');
      break;
    }

    let seasonsCount = 0;
    let seasonNumber = 0;
    let episodesTotal = 0;
    let perSeason = 0;

    let match = text.match(/по\s*(\d{1,4})\s*(?:серии?|серий|эпизодов?|эп\.?|episodes?|eps?\.?)/i);
    if (match) {
      perSeason = clampInt(match[1], 1, 9999, 0);
      text = text.replace(match[0], ' ');
    }

    match = text.match(/(\d{1,2})\s*сезон(а|ов)?/i);
    if (match) {
      const number = clampInt(match[1], 1, 99, 0);
      if (number) {
        if (match[2]) seasonsCount = number;
        else seasonNumber = number;
      }
      text = text.replace(match[0], ' ');
    } else {
      match = text.match(/сезон(?:ы)?\s*(\d{1,2})/i);
      if (match) {
        seasonNumber = clampInt(match[1], 1, 99, 0);
        text = text.replace(match[0], ' ');
      }
    }

    if (!seasonsCount && !seasonNumber) {
      match = text.match(/(\d{1,2})\s*seasons\b/i);
      if (match) {
        seasonsCount = clampInt(match[1], 1, 99, 0);
        text = text.replace(match[0], ' ');
      } else {
        match = text.match(/season\s*(\d{1,2})\b/i);
        if (match) {
          seasonNumber = clampInt(match[1], 1, 99, 0);
          text = text.replace(match[0], ' ');
        }
      }
    }

    if (!episodesTotal) {
      match = text.match(/(\d{1,4})\s*(?:серии?|эпизодов?|эп\.?|episodes?|eps?\.?)/i);
      if (!match) match = text.match(/(?:серий|эпизодов|episodes)\s*[:—–-]?\s*(\d{1,4})/i);
      if (match) {
        episodesTotal = clampInt(match[1], 1, 9999, 0);
        text = text.replace(match[0], ' ');
      }
    }

    text = text.replace(/все\s+сезон(ы|ов)?/gi, ' ');
    text = text
      .replace(/[([{]\s*[)\]}]/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[\s—–\-|•·:;,.]+/, '')
      .replace(/[\s—–\-|•·:;,]+$/, '')
      .trim();

    if (!text) return null;

    let type = explicitType || inheritedType;
    if (!type) {
      if (defaultType !== 'auto') type = defaultType;
      else type = seasonsCount || seasonNumber || episodesTotal ? 'series' : 'movie';
    }

    let seasons = [];
    let activeSeason = 1;
    if (TYPES[type].episodic) {
      if (perSeason > 0) {
        const count = Math.max(seasonsCount, seasonNumber, 1);
        seasons = Array.from({ length: count }, (_, index) => ({
          number: index + 1,
          episodesTotal: perSeason,
          episodesWatched: 0
        }));
        activeSeason = seasonNumber || 1;
      } else if (seasonNumber > 0) {
        seasons = Array.from({ length: seasonNumber }, (_, index) => ({
          number: index + 1,
          episodesTotal: index + 1 === seasonNumber ? episodesTotal : 0,
          episodesWatched: 0
        }));
        activeSeason = seasonNumber;
      } else if (seasonsCount > 0) {
        if (episodesTotal > 0 && episodesTotal % seasonsCount === 0) {
          const each = episodesTotal / seasonsCount;
          seasons = Array.from({ length: seasonsCount }, (_, index) => ({
            number: index + 1,
            episodesTotal: each,
            episodesWatched: 0
          }));
        } else {
          seasons = Array.from({ length: seasonsCount }, (_, index) => ({
            number: index + 1,
            episodesTotal: index === 0 ? episodesTotal : 0,
            episodesWatched: 0
          }));
        }
      } else if (episodesTotal > 0) {
        seasons = [{ number: 1, episodesTotal, episodesWatched: 0 }];
      }
    }

    return {
      title: text.slice(0, 160),
      type,
      status: status || (rating > 0 ? 'watched' : 'want'),
      year,
      rating,
      seasons,
      activeSeason
    };
  }

  function parseTextList(text, defaultType) {
    const lines = String(text).split(/\r?\n/);
    let currentType = null;
    let currentStatus = '';
    const items = [];
    const invalid = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (/^\/\//.test(line)) continue;
      if (/^[-–—_=*~]{3,}$/.test(line)) continue;
      const header = detectHeader(line);
      if (header) {
        if (header.type) currentType = header.type;
        if (header.status) currentStatus = header.status;
        continue;
      }
      const parsed = parseTextLine(line, currentType, currentStatus, defaultType);
      if (parsed) items.push(parsed);
      else invalid.push(line);
      if (items.length >= MAX_IMPORT) break;
    }

    return { items, invalid };
  }

  function parsedMeta(item) {
    const parts = [TYPES[item.type].label];
    if (item.year) parts.push(String(item.year));
    if (item.rating) parts.push(`★ ${item.rating}`);
    if (item.seasons.length) {
      const total = item.seasons.reduce((sum, season) => sum + season.episodesTotal, 0);
      parts.push(`${item.seasons.length} ${seasonsWord(item.seasons.length)}${total ? ` · ${total} ${episodesWord(total)}` : ''}`);
    }
    if (item.status !== 'want') parts.push(STATUSES[item.status].short);
    return parts.join(' · ');
  }

  function renderTextImportPreview(prepared, invalid) {
    const fresh = prepared.filter((item) => !item.duplicate);
    const duplicates = prepared.length - fresh.length;

    el.textImportApplyBtn.disabled = fresh.length === 0;
    el.textImportApplyBtn.textContent = fresh.length ? `Импортировать ${fresh.length}` : 'Импортировать';
    el.textImportCount.textContent = fresh.length
      ? `${fresh.length} ${titlesWord(fresh.length)} готово к импорту`
      : prepared.length
        ? 'Новых тайтлов нет'
        : '';

    if (!prepared.length && !invalid.length) {
      el.textImportPreview.innerHTML = '<div class="import-empty">Вставьте список — превью появится здесь. Заголовки и метаданные распознаются автоматически.</div>';
      return;
    }

    if (!prepared.length && invalid.length) {
      el.textImportPreview.innerHTML = `<div class="import-summary"><span class="import-stat import-stat--warn">${invalid.length} не разобрано</span></div>
        ${invalid.slice(0, 20).map((line) => `<div class="import-invalid"><code>${esc(line)}</code></div>`).join('')}`;
      return;
    }

    const summary = `<div class="import-summary">
      <span class="import-stat">${fresh.length} новых</span>
      ${duplicates ? `<span class="import-stat import-stat--muted">${duplicates} уже есть</span>` : ''}
      ${invalid.length ? `<span class="import-stat import-stat--warn">${invalid.length} не разобрано</span>` : ''}
    </div>`;

    const rows = prepared.slice(0, 200).map((item) => `<li class="import-item${item.duplicate ? ' is-duplicate' : ''}">
      <span class="import-type">${esc(TYPES[item.type].label)}</span>
      <span class="import-main">
        <span class="import-title">${esc(item.title)}</span>
        <span class="import-meta">${esc(parsedMeta(item))}</span>
      </span>
      ${item.duplicate ? '<span class="import-badge">уже есть</span>' : ''}
    </li>`).join('');

    const more = prepared.length > 200 ? `<div class="import-more">…и ещё ${prepared.length - 200}</div>` : '';
    const invalidRows = invalid.slice(0, 12)
      .map((line) => `<div class="import-invalid">Не разобрано: <code>${esc(line)}</code></div>`)
      .join('');

    el.textImportPreview.innerHTML = `${summary}<ul class="import-list">${rows}</ul>${more}${invalidRows}`;
  }

  function prepareTextImport() {
    const text = el.textImportInput.value;
    if (!text.trim()) {
      state.textImportPrepared = [];
      renderTextImportPreview([], []);
      return;
    }
    const { items, invalid } = parseTextList(text, el.textImportType.value);
    const existing = new Set(state.items.map(itemKey));
    const batch = new Set();
    const prepared = items.map((item) => {
      const key = itemKey(item);
      const duplicate = existing.has(key) || batch.has(key);
      if (!duplicate) batch.add(key);
      return { ...item, duplicate };
    });
    state.textImportPrepared = prepared;
    renderTextImportPreview(prepared, invalid);
  }

  function openTextImport() {
    prepareTextImport();
    if (!el.textImportDialog.open) el.textImportDialog.showModal();
    syncModalOpenClass();
    window.setTimeout(() => el.textImportInput.focus(), 60);
  }

  function applyTextImport() {
    const fresh = state.textImportPrepared.filter((item) => !item.duplicate);
    if (!fresh.length) return;

    const now = Date.now();
    const added = [];
    for (const parsed of fresh.slice(0, MAX_IMPORT)) {
      const item = normalizeItem({
        ...parsed,
        id: uid(),
        favorite: false,
        createdAt: now + added.length,
        updatedAt: now + added.length
      });
      if (item) added.push(item);
    }
    if (!added.length) {
      showToast('Не удалось добавить тайтлы из текста', 'error');
      return;
    }

    state.items.push(...added);
    state.status = 'all';
    state.type = 'all';
    state.genre = 'all';
    state.favoriteOnly = false;
    state.search = '';
    el.search.value = '';
    state.highlightId = added[0].id;
    persist();
    render();
    autoFillPosters();
    el.textImportDialog.close();
    el.textImportInput.value = '';
    state.textImportPrepared = [];
    el.textImportPreview.innerHTML = '';
    el.textImportApplyBtn.disabled = true;
    el.textImportCount.textContent = '';

    showToast(`Из текста добавлено ${added.length} ${titlesWord(added.length)}`, 'success', {
      actionLabel: 'Отменить',
      onAction: () => {
        const ids = new Set(added.map((item) => item.id));
        const deletedAt = Date.now();
        for (const item of added) recordDeletedItem(item.id, Math.max(deletedAt, (Number(item.updatedAt) || 0) + 1));
        state.items = state.items.filter((item) => !ids.has(item.id));
        persist();
        render();
        showToast('Импорт из текста отменён');
      }
    });
  }

  function bindTextImportEvents() {
    el.closeTextImportBtn.addEventListener('click', () => el.textImportDialog.close());
    el.cancelTextImportBtn.addEventListener('click', () => el.textImportDialog.close());
    el.textImportDialog.addEventListener('click', (event) => {
      if (event.target === el.textImportDialog) el.textImportDialog.close();
    });
    el.textImportDialog.addEventListener('close', syncModalOpenClass);
    el.textImportInput.addEventListener('input', prepareTextImport);
    el.textImportType.addEventListener('change', prepareTextImport);
    el.textImportApplyBtn.addEventListener('click', applyTextImport);
  }

  // ===== Где посмотреть? (TMDB + JustWatch) =====

  const WATCH_REGIONS = new Set(Array.from(el.watchRegionSelect.options).map((option) => option.value));
  const watchResultsCache = new Map();

  function cleanTmdbKey(value) {
    return String(value || '').trim().replace(/[^\x20-\x7E]/g, '');
  }

  function getTmdbApiKey() {
    try { return cleanTmdbKey(localStorage.getItem(TMDB_API_KEY) || ''); } catch (error) { return ''; }
  }

  function setTmdbApiKey(value) {
    try {
      const key = cleanTmdbKey(value);
      if (key) localStorage.setItem(TMDB_API_KEY, key);
      else localStorage.removeItem(TMDB_API_KEY);
      return true;
    } catch (error) {
      return false;
    }
  }

  function getWatchRegion() {
    try {
      const saved = String(localStorage.getItem(TMDB_REGION_KEY) || '').toUpperCase();
      if (WATCH_REGIONS.has(saved)) return saved;
    } catch (error) {}
    const browserRegion = String((navigator.language || 'ru-RU').split('-')[1] || '').toUpperCase();
    return WATCH_REGIONS.has(browserRegion) ? browserRegion : 'RU';
  }

  function setWatchRegion(region) {
    const value = String(region || '').toUpperCase();
    if (!WATCH_REGIONS.has(value)) return;
    try { localStorage.setItem(TMDB_REGION_KEY, value); } catch (error) {}
  }

  async function tmdbRequest(path, params = {}, apiKeyOverride = '') {
    const apiKey = cleanTmdbKey(apiKeyOverride || getTmdbApiKey());
    if (!apiKey) throw new Error('Сначала добавьте TMDB API Key в настройках площадок.');
    const query = new URLSearchParams({ api_key: apiKey, language: 'ru-RU', ...params });
    const endpoint = 'https://api.themoviedb.org/3' + path + '?' + query.toString();
    return fetchJson(endpoint);
  }

  function normalizedSearchTitle(value) {
    return String(value || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('ru-RU')
      .replace(/ё/g, 'е')
      .replace(/[^a-z0-9а-я]+/gi, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  function tmdbItemYear(entry, mediaType) {
    const date = mediaType === 'movie' ? entry.release_date : entry.first_air_date;
    return date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : 0;
  }

  function scoreTmdbMatch(entry, title, year, mediaType) {
    const wanted = normalizedSearchTitle(title);
    const names = mediaType === 'movie'
      ? [entry.title, entry.original_title]
      : [entry.name, entry.original_name];
    const cleanNames = names.map(normalizedSearchTitle).filter(Boolean);
    let score = 0;
    if (cleanNames.includes(wanted)) score += 100;
    else if (cleanNames.some((name) => name.startsWith(wanted) || wanted.startsWith(name))) score += 55;
    else if (cleanNames.some((name) => name.includes(wanted) || wanted.includes(name))) score += 35;

    const resultYear = tmdbItemYear(entry, mediaType);
    if (year && resultYear) {
      const distance = Math.abs(year - resultYear);
      if (distance === 0) score += 24;
      else if (distance === 1) score += 10;
      else if (distance > 4) score -= 15;
    }
    score += Math.min(5, Math.max(0, Number(entry.popularity) || 0) / 100);
    return score;
  }

  async function findTmdbMatch(item) {
    const mediaType = item.type === 'movie' ? 'movie' : 'tv';
    const params = { query: item.title, include_adult: 'false', page: '1' };
    if (item.year) {
      if (mediaType === 'movie') params.year = String(item.year);
      else params.first_air_date_year = String(item.year);
    }
    const data = await tmdbRequest('/search/' + mediaType, params);
    const results = data && Array.isArray(data.results) ? data.results : [];
    if (!results.length) return null;

    const best = results
      .map((entry) => ({ entry, score: scoreTmdbMatch(entry, item.title, item.year, mediaType) }))
      .sort((a, b) => b.score - a.score)[0];
    if (!best || best.score < 25) return null;
    return { ...best.entry, mediaType, matchScore: best.score };
  }

  function watchProviderPageUrl(match, suppliedLink) {
    if (suppliedLink && /^https:\/\//i.test(suppliedLink)) return suppliedLink;
    return match.mediaType === 'movie'
      ? `https://www.themoviedb.org/movie/${encodeURIComponent(match.id)}`
      : `https://www.themoviedb.org/tv/${encodeURIComponent(match.id)}`;
  }

  function watchProviderGroup(title, providers, key) {
    const entries = Array.isArray(providers) ? providers : [];
    if (!entries.length) return '';
    const seen = new Set();
    const unique = entries.filter((entry) => {
      const id = entry && (entry.provider_id || entry.provider_name);
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    const cards = unique.map((provider) => {
      const name = provider.provider_name || 'Стриминговый сервис';
      const logo = provider.logo_path ? `https://image.tmdb.org/t/p/w92${provider.logo_path}` : '';
      return `<div class="watch-provider">
        ${logo
          ? `<span class="watch-provider-logo"><img src="${esc(posterDisplayUrl(logo))}" data-direct-src="${esc(logo)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>`
          : `<span class="watch-provider-logo watch-provider-logo--fallback">${esc(titleInitial(name))}</span>`}
        <span class="watch-provider-name">${esc(name)}</span>
      </div>`;
    }).join('');
    return `<section class="watch-group watch-group--${key}"><h3>${esc(title)}</h3><div class="watch-provider-grid">${cards}</div></section>`;
  }

  function renderWatchPrompt(message, kind = 'info', extra = '') {
    const icon = kind === 'error' ? 'alert' : kind === 'empty' ? 'search' : 'info';
    el.watchResults.innerHTML = `<div class="watch-message watch-message--${kind}"><span class="watch-message-icon">${ico(icon)}</span><div><strong>${esc(message)}</strong>${extra ? `<p>${extra}</p>` : ''}</div></div>`;
  }

  function renderWatchData(item, match, regionData, region) {
    const matchedTitle = match.mediaType === 'movie' ? match.title : match.name;
    const year = tmdbItemYear(match, match.mediaType);
    const pageUrl = watchProviderPageUrl(match, regionData && regionData.link);
    const groups = [
      watchProviderGroup('Бесплатно', regionData && regionData.free, 'free'),
      watchProviderGroup('Бесплатно с рекламой', regionData && regionData.ads, 'ads'),
      watchProviderGroup('По подписке', regionData && regionData.flatrate, 'flatrate'),
      watchProviderGroup('Аренда', regionData && regionData.rent, 'rent'),
      watchProviderGroup('Покупка', regionData && regionData.buy, 'buy')
    ].filter(Boolean);

    const intro = `<div class="watch-match"><div><span class="watch-match-label">Совпадение в каталоге TMDB</span><strong>${esc(matchedTitle || item.title)}</strong><span>${year || item.year || 'Год не указан'} · ${match.mediaType === 'movie' ? 'Фильм' : 'Сериал'}</span></div><a href="${esc(pageUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary watch-open-link">Открыть варианты <svg class="icon"><use href="#i-arrow-up-right"/></svg></a></div>`;

    if (!groups.length) {
      el.watchResults.innerHTML = `${intro}<div class="watch-message watch-message--empty"><span class="watch-message-icon">${ico('search')}</span><div><strong>Площадки не найдены</strong><p>TMDB / JustWatch пока не показывают доступные варианты для этого тайтла в выбранной стране. Проверьте другой регион или откройте страницу TMDB.</p></div></div>`;
      return;
    }

    el.watchResults.innerHTML = `${intro}<div class="watch-groups">${groups.join('')}</div><p class="watch-results-note">Список зависит от выбранной страны и может меняться. Доступность указана по данным JustWatch; кнопка выше открывает страницу с актуальными вариантами и ссылками на сервисы.</p>`;
    $$('.watch-provider-logo img', el.watchResults).forEach(bindPosterImage);
  }

  async function loadWatchProviders() {
    const item = state.watchCurrentItem;
    if (!item) {
      renderWatchPrompt('Откройте «Где посмотреть?» на карточке фильма, сериала или аниме, чтобы подобрать площадки.', 'info');
      return;
    }
    const apiKey = getTmdbApiKey();
    if (!apiKey) {
      renderWatchPrompt('Подключите TMDB API, чтобы увидеть сервисы и варианты просмотра.', 'info', 'Нажмите «API-ключ», вставьте свой TMDB API Key (v3) и сохраните его. Ключ хранится только на этом устройстве.');
      el.watchKeyPanel.hidden = false;
      return;
    }

    const region = getWatchRegion();
    const requestId = ++state.watchRequestId;
    const cacheKey = [region, item.type, normalizedSearchTitle(item.title), item.year || ''].join('|');
    const cached = watchResultsCache.get(cacheKey);
    if (cached && Date.now() - cached.savedAt < 6 * 60 * 60 * 1000) {
      renderWatchData(item, cached.match, cached.regionData, region);
      return;
    }

    el.watchRefreshBtn.disabled = true;
    el.watchRefreshBtn.classList.add('is-loading');
    renderWatchPrompt('Ищем тайтл и проверяем доступность площадок…', 'loading');
    try {
      const match = await findTmdbMatch(item);
      if (requestId !== state.watchRequestId) return;
      if (!match) {
        const manualUrl = 'https://www.themoviedb.org/search?query=' + encodeURIComponent(item.title);
        renderWatchPrompt('Не удалось точно найти этот тайтл в TMDB.', 'empty', `Проверьте название или <a href="${esc(manualUrl)}" target="_blank" rel="noopener noreferrer">найдите его вручную в TMDB</a>. Для аниме попробуйте альтернативное название.`);
        return;
      }
      const providerData = await tmdbRequest(`/${match.mediaType}/${match.id}/watch/providers`);
      if (requestId !== state.watchRequestId) return;
      const regionData = providerData && providerData.results && providerData.results[region]
        ? providerData.results[region]
        : null;
      watchResultsCache.set(cacheKey, { savedAt: Date.now(), match, regionData });
      renderWatchData(item, match, regionData, region);
    } catch (error) {
      if (requestId !== state.watchRequestId) return;
      const message = error && error.message ? error.message : String(error);
      const invalidKey = /invalid api key|api key.*valid|401|unauthorized/i.test(message);
      renderWatchPrompt(
        invalidKey ? 'TMDB не принял API-ключ.' : 'Не удалось получить данные о площадках.',
        'error',
        invalidKey
          ? 'Проверьте, что вставили именно API Key (v3 auth), а не API Read Access Token. Откройте настройки ключа и сохраните его заново.'
          : 'Проверьте подключение к интернету и попробуйте ещё раз. Если ошибка повторяется, проверьте API-ключ TMDB.'
      );
    } finally {
      if (requestId === state.watchRequestId) {
        el.watchRefreshBtn.disabled = false;
        el.watchRefreshBtn.classList.remove('is-loading');
      }
    }
  }

  function openWatchDialog(item) {
    state.watchRequestId += 1;
    state.watchCurrentItem = item || null;
    const region = getWatchRegion();
    el.watchRegionSelect.value = region;
    el.watchEyebrow.textContent = item ? 'Доступность по стране' : 'Настройка функции';
    el.watchTitle.textContent = item ? 'Где посмотреть?' : 'Площадки для просмотра';
    el.watchSubtitle.textContent = item
      ? `${item.title}${item.year ? ' · ' + item.year : ''} · ${TYPES[item.type].label}`
      : 'Выберите страну и подключите поиск доступности фильмов, сериалов и аниме.';
    el.watchRefreshBtn.hidden = !item;
    el.watchKeyPanel.hidden = Boolean(getTmdbApiKey());
    el.watchSettingsToggle.querySelector('span').textContent = getTmdbApiKey() ? 'Изменить API-ключ' : 'Настроить API-ключ';
    el.tmdbApiKeyInput.value = '';
    el.watchRemoveApiKeyBtn.hidden = !getTmdbApiKey();
    if (!el.watchDialog.open) el.watchDialog.showModal();
    document.body.classList.add('modal-open');
    if (item) loadWatchProviders();
    else renderWatchPrompt('Сначала подключите API-ключ TMDB. После этого кнопка «Где посмотреть?» появится в действиях каждой карточки.', 'info');
  }

  function bindWatchEvents() {
    const tmdbLogo = $('.tmdb-brand img');
    if (tmdbLogo) tmdbLogo.addEventListener('error', () => tmdbLogo.remove(), { once: true });
    el.closeWatchBtn.addEventListener('click', () => el.watchDialog.close());
    el.watchDialog.addEventListener('click', (event) => {
      if (event.target === el.watchDialog) el.watchDialog.close();
    });
    el.watchDialog.addEventListener('close', () => {
      state.watchRequestId += 1;
      state.watchCurrentItem = null;
      syncModalOpenClass();
    });
    el.watchRegionSelect.addEventListener('change', () => {
      setWatchRegion(el.watchRegionSelect.value);
      if (state.watchCurrentItem) loadWatchProviders();
    });
    el.watchRefreshBtn.addEventListener('click', () => loadWatchProviders());
    el.watchSettingsToggle.addEventListener('click', () => {
      el.watchKeyPanel.hidden = !el.watchKeyPanel.hidden;
      if (!el.watchKeyPanel.hidden) {
        el.tmdbApiKeyInput.value = getTmdbApiKey();
        el.tmdbApiKeyInput.focus();
      }
    });
    el.watchSaveApiKeyBtn.addEventListener('click', async () => {
      const candidate = cleanTmdbKey(el.tmdbApiKeyInput.value);
      if (!candidate) {
        renderWatchPrompt('Вставьте TMDB API Key (v3).', 'error');
        el.tmdbApiKeyInput.focus();
        return;
      }
      el.watchSaveApiKeyBtn.disabled = true;
      el.watchSaveApiKeyBtn.classList.add('is-loading');
      try {
        await tmdbRequest('/configuration', {}, candidate);
        if (!setTmdbApiKey(candidate)) throw new Error('Браузер не разрешил сохранить ключ. Проверьте настройки хранилища.');
        el.watchKeyPanel.hidden = true;
        el.watchSettingsToggle.querySelector('span').textContent = 'Изменить API-ключ';
        el.watchRemoveApiKeyBtn.hidden = false;
        showToast('TMDB API-ключ сохранён на этом устройстве');
        if (state.watchCurrentItem) await loadWatchProviders();
        else renderWatchPrompt('Ключ подключён. Теперь откройте карточку любого тайтла и нажмите «Где посмотреть?».', 'info');
      } catch (error) {
        const message = error && error.message ? error.message : String(error);
        renderWatchPrompt(/401|invalid api key|api key/i.test(message) ? 'TMDB отклонил этот ключ.' : 'Не удалось проверить API-ключ.', 'error', 'Убедитесь, что скопирован именно API Key (v3 auth), затем попробуйте ещё раз.');
      } finally {
        el.watchSaveApiKeyBtn.disabled = false;
        el.watchSaveApiKeyBtn.classList.remove('is-loading');
      }
    });
    el.watchRemoveApiKeyBtn.addEventListener('click', () => {
      setTmdbApiKey('');
      el.tmdbApiKeyInput.value = '';
      el.watchKeyPanel.hidden = false;
      el.watchRemoveApiKeyBtn.hidden = true;
      el.watchSettingsToggle.querySelector('span').textContent = 'Настроить API-ключ';
      watchResultsCache.clear();
      renderWatchPrompt('TMDB API-ключ удалён с этого устройства.', 'info');
    });
  }

  // ===== Синхронизация с GitHub (Gist) =====

  const SYNC_TOKEN_KEY = 'kinopolka.sync.token';
  const SYNC_GIST_ID_KEY = 'kinopolka.sync.gistId';
  const SYNC_GIST_DESCRIPTION = 'Кинополка sync';

  function cleanToken(token) {
    return String(token || '').trim().replace(/[^\x20-\x7E]/g, '');
  }

  function getSyncToken() {
    try { return cleanToken(localStorage.getItem(SYNC_TOKEN_KEY) || ''); } catch (e) { return ''; }
  }

  function setSyncToken(token) {
    try { localStorage.setItem(SYNC_TOKEN_KEY, cleanToken(token)); } catch (e) {}
  }

  function getSyncGistId() {
    try { return localStorage.getItem(SYNC_GIST_ID_KEY) || ''; } catch (e) { return ''; }
  }

  function setSyncGistId(id) {
    try { localStorage.setItem(SYNC_GIST_ID_KEY, id); } catch (e) {}
  }

  function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function base64ToUtf8(base64) {
    const binary = atob(String(base64).replace(/\s/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  async function githubApiFetch(url, options) {
    const token = getSyncToken();
    if (!token) throw new Error('Не настроен токен GitHub');
    const response = await fetch(url, {
      ...options,
      headers: Object.assign({
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + token,
        'X-GitHub-Api-Version': '2022-11-28'
      }, (options && options.headers) || {})
    });
    if (!response.ok) {
      let message = 'HTTP ' + response.status;
      try {
        const data = await response.json();
        if (data && data.message) message = data.message;
      } catch (e) {}
      const err = new Error(message);
      err.status = response.status;
      throw err;
    }
    return response.json();
  }

  function buildSyncPayload() {
    return {
      version: 4,
      items: state.items,
      deleted: normalizeDeletedItems(state.deleted),
      savedAt: Date.now()
    };
  }

  function parseSyncFileContent(content) {
    const value = String(content || '').trim();
    if (!value) throw new Error('Файл sync.json пустой');
    try {
      const parsed = JSON.parse(value);
      if (parsed && Array.isArray(parsed.items)) return parsed;
    } catch (e) {}
    try {
      const parsed = JSON.parse(base64ToUtf8(value));
      if (parsed && Array.isArray(parsed.items)) return parsed;
    } catch (e) {}
    throw new Error('Не удалось прочитать данные в GitHub Gist');
  }

  async function listSyncGists() {
    const matches = [];
    for (let page = 1; page <= 20; page++) {
      const list = await githubApiFetch('https://api.github.com/gists?per_page=100&page=' + page);
      if (!Array.isArray(list)) throw new Error('GitHub вернул некорректный список Gist');
      for (const gist of list) {
        if (gist && gist.public === false && gist.description === SYNC_GIST_DESCRIPTION && gist.files && gist.files['sync.json']) {
          matches.push(gist);
        }
      }
      if (list.length < 100) break;
    }
    return matches;
  }

  async function createSyncGist() {
    const payload = buildSyncPayload();
    const body = {
      description: SYNC_GIST_DESCRIPTION,
      public: false,
      files: { 'sync.json': { filename: 'sync.json', content: utf8ToBase64(JSON.stringify(payload)) } }
    };
    const gist = await githubApiFetch('https://api.github.com/gists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!gist || !gist.id) throw new Error('GitHub не вернул ID созданного Gist');
    setSyncGistId(gist.id);
    return gist.id;
  }

  async function readSyncGist(gistId) {
    const gist = await githubApiFetch('https://api.github.com/gists/' + encodeURIComponent(gistId));
    const file = gist.files && gist.files['sync.json'];
    if (!file || !file.content) throw new Error('В одном из Gist нет файла sync.json');
    if (file.truncated) throw new Error('Файл синхронизации слишком большой для чтения через GitHub API');
    return parseSyncFileContent(file.content);
  }

  async function discoverSyncGists() {
    const found = await listSyncGists();
    if (!found.length) {
      const gistId = await createSyncGist();
      return { gistId, payloads: [buildSyncPayload()] };
    }

    // В старой версии каждое устройство могло создать свой Gist.
    // Собираем данные из всех таких Gist, чтобы ничего не потерять при переходе.
    found.sort((a, b) => {
      const aTime = Date.parse(a.created_at || '') || 0;
      const bTime = Date.parse(b.created_at || '') || 0;
      return aTime - bTime || String(a.id).localeCompare(String(b.id));
    });

    const gistId = found[0].id;
    const payloads = [];
    for (const gist of found) {
      payloads.push(await readSyncGist(gist.id));
    }
    setSyncGistId(gistId);
    return { gistId, payloads };
  }

  function itemSyncVersion(item) {
    const value = Number(item && (item.updatedAt || item.createdAt));
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function mergeSyncPayload(remotePayloads, localItems, localDeleted) {
    const itemsById = new Map();
    const deletedById = new Map();
    const payloads = [...(Array.isArray(remotePayloads) ? remotePayloads : []), {
      items: localItems,
      deleted: localDeleted
    }];

    for (const payload of payloads) {
      if (!payload || typeof payload !== 'object') continue;
      const items = Array.isArray(payload.items) ? payload.items : [];
      for (const item of items) {
        if (!item || typeof item.id !== 'string' || !item.id) continue;
        const current = itemsById.get(item.id);
        if (!current || itemSyncVersion(item) >= itemSyncVersion(current)) {
          itemsById.set(item.id, item);
        }
      }
      for (const deleted of normalizeDeletedItems(payload.deleted)) {
        const current = deletedById.get(deleted.id);
        if (!current || deleted.deletedAt > current.deletedAt) deletedById.set(deleted.id, deleted);
      }
    }

    const mergedItems = [];
    for (const [id, item] of itemsById) {
      const tombstone = deletedById.get(id);
      if (tombstone && tombstone.deletedAt >= itemSyncVersion(item)) continue;
      mergedItems.push(item);
      if (tombstone) deletedById.delete(id);
    }

    return {
      items: mergedItems.map(normalizeItem).filter(Boolean),
      deleted: Array.from(deletedById.values())
    };
  }

  async function pushSyncPayload(gistId) {
    if (!gistId) throw new Error('Не найден общий Gist для синхронизации');
    const payload = buildSyncPayload();
    const body = {
      files: {
        'sync.json': {
          filename: 'sync.json',
          content: utf8ToBase64(JSON.stringify(payload))
        }
      }
    };
    await githubApiFetch('https://api.github.com/gists/' + encodeURIComponent(gistId), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  async function syncWithRemote() {
    const { gistId, payloads } = await discoverSyncGists();
    const merged = mergeSyncPayload(payloads, state.items, state.deleted);
    state.items = merged.items;
    state.deleted = merged.deleted;
    persist();
    await pushSyncPayload(gistId);
    render();
    showToast('Синхронизировано с GitHub');
  }

  function openSyncSetup() {
    if (!getSyncToken()) {
      el.syncTokenInput.value = '';
      el.syncSetupDialog.showModal();
      return;
    }
    runSync().catch((error) => {
      const message = error && error.message ? error.message : String(error);
      const isAuthError = /bad credentials|unauthorized|401|403/i.test(message);
      if (isAuthError) {
        el.syncTokenInput.value = getSyncToken();
        el.syncSetupDialog.showModal();
        showToast('Токен отклонён. Введите новый токен.', 'error');
        return;
      }
      showToast('Не удалось синхронизировать: ' + message, 'error', {
        actionLabel: 'Сменить токен',
        onAction: () => {
          el.syncTokenInput.value = getSyncToken();
          el.syncSetupDialog.showModal();
        }
      });
    });
  }

  async function runSync() {
    if (!getSyncToken()) {
      el.syncTokenInput.value = '';
      el.syncSetupDialog.showModal();
      return;
    }
    await syncWithRemote();
  }

  function bindSyncSetupEvents() {
    el.closeSyncSetupBtn.addEventListener('click', () => el.syncSetupDialog.close());
    el.cancelSyncSetupBtn.addEventListener('click', () => el.syncSetupDialog.close());
    el.resetSyncTokenBtn.addEventListener('click', () => {
      setSyncToken('');
      setSyncGistId('');
      el.syncTokenInput.value = '';
      el.syncSetupDialog.close();
      showToast('Токен синхронизации сброшен');
    });
    el.syncSetupDialog.addEventListener('click', (event) => {
      if (event.target === el.syncSetupDialog) el.syncSetupDialog.close();
    });
    el.syncSetupDialog.addEventListener('close', syncModalOpenClass);
    el.saveSyncTokenBtn.addEventListener('click', () => {
      const value = el.syncTokenInput.value.trim();
      if (!value) {
        showToast('Введите токен GitHub', 'error');
        return;
      }
      setSyncToken(value);
      el.syncSetupDialog.close();
      runSync().catch((error) => {
        const message = error && error.message ? error.message : String(error);
        const isAuthError = /bad credentials|unauthorized|401|403/i.test(message);
        if (isAuthError) {
          el.syncTokenInput.value = getSyncToken();
          el.syncSetupDialog.showModal();
          showToast('Токен отклонён. Введите новый токен.', 'error');
          return;
        }
        showToast('Не удалось синхронизировать: ' + message, 'error', {
          actionLabel: 'Сменить токен',
          onAction: () => {
            el.syncTokenInput.value = getSyncToken();
            el.syncSetupDialog.showModal();
          }
        });
      });
    });
  }

  // ===== Резервные копии =====

  function backupSavedToast(message) {
    const meta = loadBackupMeta();
    meta.lastBackupAt = Date.now();
    meta.snoozedUntil = 0;
    saveBackupMeta(meta);
    renderBackupBanner();
    showToast(message || 'Резервная копия скачана');
  }

  function exportData() {
    const payload = {
      app: 'kinopolka',
      version: 2,
      exportedAt: new Date().toISOString(),
      items: state.items
    };
    const json = JSON.stringify(payload, null, 2);
    const filename = `kinopolka-${new Date().toISOString().slice(0, 10)}.json`;
    const nativeBridge = window.KinopolkaAndroid;

    if (nativeBridge && typeof nativeBridge.saveBackup === 'function') {
      try {
        if (nativeBridge.saveBackup(filename, json)) {
          backupSavedToast('Резервная копия готова');
          return;
        }
      } catch (error) {
        /* если мост недоступен, скачиваем как обычно */
      }
    }

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);

    backupSavedToast('Резервная копия скачана');
  }

  async function importFile(file) {
    if (!file) return;

    try {
      if (file.size > 10 * 1024 * 1024) {
        showToast('Файл слишком большой для коллекции', 'error');
        return;
      }

      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawList = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.items) ? parsed.items : [];
      const normalized = rawList.slice(0, MAX_IMPORT).map(normalizeItem).filter(Boolean);

      if (!normalized.length) {
        showToast('В файле не нашлось тайтлов', 'error');
        return;
      }

      const existingIds = new Set(state.items.map((item) => item.id));
      const added = [];
      for (const item of normalized) {
        if (existingIds.has(item.id)) continue;
        existingIds.add(item.id);
        added.push(item);
      }

      if (!added.length) {
        showToast('Все тайтлы из файла уже есть в коллекции', 'info');
        return;
      }

      for (const item of added) {
        clearDeletedItem(item.id);
        item.updatedAt = Math.max(Date.now(), Number(item.updatedAt) || 0);
      }
      state.items.push(...added);
      state.highlightId = added[0].id;
      persist();
      render();
      autoFillPosters();

      showToast(`Из файла добавлено ${added.length} ${titlesWord(added.length)}`, 'success', {
        actionLabel: 'Отменить',
        onAction: () => {
          const addedIds = new Set(added.map((item) => item.id));
          const deletedAt = Date.now();
          for (const item of added) recordDeletedItem(item.id, Math.max(deletedAt, (Number(item.updatedAt) || 0) + 1));
          state.items = state.items.filter((item) => !addedIds.has(item.id));
          persist();
          render();
          showToast('Импорт отменён');
        }
      });
    } catch (error) {
      showToast('Не удалось прочитать файл. Нужен JSON, сохранённый в Кинополке.', 'error');
    }
  }

  function bindBackupEvents() {
    el.importInput.addEventListener('change', () => {
      const file = el.importInput.files && el.importInput.files[0];
      el.importInput.value = '';
      if (file) importFile(file);
    });
  }

  // ===== Запуск =====

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        /* офлайн-режим просто не включится */
      });
    });
  }

  function init() {
    const prefs = loadPrefs();
    state.items = loadItems();
    state.deleted = loadDeletedItems();
    state.sort = prefs.sort;
    state.view = prefs.view;
    el.sort.value = state.sort;

    const isMac = /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent || '');
    el.searchKbd.textContent = isMac ? '⌘ K' : 'Ctrl K';

    applyTheme(currentTheme());
    buildGenreChips();
    bindStaticEvents();
    bindModalEvents();
    bindAutofillEvents();
    bindRandomEvents();
    bindStatsEvents();
    bindTextImportEvents();
    bindSyncSetupEvents();
    bindWatchEvents();
    bindBackupEvents();
    render();
    autoFillPosters();
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();