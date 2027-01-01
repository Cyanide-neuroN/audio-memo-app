(function (global) {
  'use strict';

  const AudioMemo = (global.AudioMemo = global.AudioMemo || {});
  const CONFIG = AudioMemo.CONFIG;
  const Storage = AudioMemo.Storage;
  const Formatter = AudioMemo.Formatter;

  // アプリケーション状態
  const state = {
    memos: [],
    currentMemo: AudioMemo.createEmptyMemo(),
    isDirty: false,
    isRestoredDraft: false,
    searchQuery: '',
    categoryFilter: '',
    prefs: Storage.loadPrefs(),
    presetsStore: Storage.loadPresetsStore(),
    copiedThreadSignatures: new Set(),
    draftTimer: null,
  };

  // DOM参照
  const dom = {};

  const FORM_FIELD_MAP = [
    ['fieldDate', 'date'],
    ['fieldModelName', 'modelName'],
    ['fieldCategory', 'category'],
    ['fieldEnvironment', 'environment'],
    ['fieldTracks', 'tracks'],
    ['fieldTags', 'tags'],
    ['fieldRawMemo', 'rawMemo'],
    ['fieldSoundSignature', 'soundSignature'],
    ['fieldSoundSignatureDetail', 'soundSignatureDetail'],
    ['fieldSoundSignatureCustom', 'soundSignatureCustom'],
    ['fieldBasicPerformanceRating', 'basicPerformanceRating'],
    ['fieldBasicPerformanceText', 'basicPerformanceText'],
    ['fieldIntro', 'intro'],
    ['fieldResolutionRating', 'resolutionRating'],
    ['fieldResolutionText', 'resolutionText'],
    ['fieldSeparationRating', 'separationRating'],
    ['fieldSeparationText', 'separationText'],
    ['fieldBassRating', 'bassRating'],
    ['fieldBassText', 'bassText'],
    ['fieldMidRating', 'midRating'],
    ['fieldMidText', 'midText'],
    ['fieldTrebleRating', 'trebleRating'],
    ['fieldTrebleText', 'trebleText'],
    ['fieldSoundstageRating', 'soundstageRating'],
    ['fieldSoundstageText', 'soundstageText'],
    ['fieldFitAndIsolationRating', 'fitAndIsolationRating'],
    ['fieldFitAndIsolation', 'fitAndIsolation'],
    ['fieldDrivingAndNotes', 'drivingAndNotes'],
    ['fieldSummary', 'summary'],
    ['fieldXShortPost', 'xShortPost'],
  ];

  function cacheDom() {
    dom.modeToggleBtn = document.getElementById('modeToggleBtn');
    dom.themeToggleBtn = document.getElementById('themeToggleBtn');
    dom.newMemoBtn = document.getElementById('newMemoBtn');
    dom.exportJsonBtn = document.getElementById('exportJsonBtn');
    dom.importJsonBtn = document.getElementById('importJsonBtn');
    dom.importFileInput = document.getElementById('importFileInput');
    dom.saveStatusBadge = document.getElementById('saveStatusBadge');
    dom.saveMemoBtn = document.getElementById('saveMemoBtn');
    dom.openOutputBtn = document.getElementById('openOutputBtn');

    dom.draftBanner = document.getElementById('draftBanner');
    dom.discardDraftBtn = document.getElementById('discardDraftBtn');

    dom.searchInput = document.getElementById('searchInput');
    dom.categoryFilter = document.getElementById('categoryFilter');
    dom.memoCountLabel = document.getElementById('memoCountLabel');
    dom.memoList = document.getElementById('memoList');
    dom.emptyListMessage = document.getElementById('emptyListMessage');

    dom.memoForm = document.getElementById('memoForm');
    dom.toggleMetaBtn = document.getElementById('toggleMetaBtn');
    dom.metaFieldsContainer = document.getElementById('metaFieldsContainer');
    dom.deleteMemoBtn = document.getElementById('deleteMemoBtn');
    dom.addComparisonItemBtn = document.getElementById('addComparisonItemBtn');
    dom.comparisonItemsList = document.getElementById('comparisonItemsList');

    // プリセット・履歴コントロール
    dom.presetUi = {
      environment: {
        label: '試聴環境',
        input: document.getElementById('fieldEnvironment'),
        select: document.getElementById('envPresetSelect'),
        addBtn: document.getElementById('addEnvPresetBtn'),
        delBtn: document.getElementById('delEnvPresetBtn'),
        datalist: document.getElementById('envHistoryDatalist'),
      },
      tracks: {
        label: '試聴曲',
        input: document.getElementById('fieldTracks'),
        select: document.getElementById('tracksPresetSelect'),
        addBtn: document.getElementById('addTracksPresetBtn'),
        delBtn: document.getElementById('delTracksPresetBtn'),
        datalist: document.getElementById('tracksHistoryDatalist'),
      },
    };

    dom.fields = {};
    FORM_FIELD_MAP.forEach(function (pair) {
      dom.fields[pair[0]] = document.getElementById(pair[0]);
    });

    // 出力モーダル関連
    dom.outputModal = document.getElementById('outputModal');
    dom.outputModalModelName = document.getElementById('outputModalModelName');
    dom.closeOutputBtn = document.getElementById('closeOutputBtn');
    dom.optIncludeMeta = document.getElementById('optIncludeMeta');
    dom.optIncludeHashtags = document.getElementById('optIncludeHashtags');
    dom.tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
    dom.tabPanelX = document.getElementById('tabPanelX');
    dom.tabPanelPlain = document.getElementById('tabPanelPlain');
    dom.tabPanelBlog = document.getElementById('tabPanelBlog');

    dom.importSummaryToXBtn = document.getElementById('importSummaryToXBtn');
    dom.xShortHashtagPreview = document.getElementById('xShortHashtagPreview');
    dom.xShortCounter = document.getElementById('xShortCounter');
    dom.copyXShortBtn = document.getElementById('copyXShortBtn');
    dom.openXIntentBtn = document.getElementById('openXIntentBtn');
    dom.xShortOverWarning = document.getElementById('xShortOverWarning');

    dom.xThreadSummary = document.getElementById('xThreadSummary');
    dom.xThreadList = document.getElementById('xThreadList');

    dom.plainCharCount = document.getElementById('plainCharCount');
    dom.copyPlainBtn = document.getElementById('copyPlainBtn');
    dom.plainPreview = document.getElementById('plainPreview');

    dom.blogCharCount = document.getElementById('blogCharCount');
    dom.copyBlogBtn = document.getElementById('copyBlogBtn');
    dom.blogPreview = document.getElementById('blogPreview');

    dom.toastContainer = document.getElementById('toastContainer');
  }

  function populateSelectOptions() {
    CONFIG.CATEGORIES.forEach(function (cat) {
      const opt1 = document.createElement('option');
      opt1.value = cat;
      opt1.textContent = cat;
      dom.fields.fieldCategory.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = cat;
      opt2.textContent = cat;
      dom.categoryFilter.appendChild(opt2);
    });

    CONFIG.SOUND_SIGNATURES.forEach(function (sig) {
      const opt = document.createElement('option');
      opt.value = sig;
      opt.textContent = sig;
      dom.fields.fieldSoundSignature.appendChild(opt);
    });

    CONFIG.DONSHARI_DETAILS.forEach(function (detail) {
      const opt = document.createElement('option');
      opt.value = detail;
      opt.textContent = detail;
      dom.fields.fieldSoundSignatureDetail.appendChild(opt);
    });

    CONFIG.FIT_ISOLATION_RATINGS.forEach(function (rating) {
      const opt = document.createElement('option');
      opt.value = rating;
      opt.textContent = rating;
      dom.fields.fieldFitAndIsolationRating.appendChild(opt);
    });

    const ratingSelects = document.querySelectorAll('.rating-select');
    ratingSelects.forEach(function (selectEl) {
      CONFIG.QUALITATIVE_RATINGS.forEach(function (rating) {
        const opt = document.createElement('option');
        opt.value = rating;
        opt.textContent = rating;
        selectEl.appendChild(opt);
      });
    });
  }

  function showToast(message, type) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    if (type === 'error') toast.classList.add('toast-error');
    if (type === 'success') toast.classList.add('toast-success');
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    requestAnimationFrame(function () {
      toast.classList.add('show');
    });

    setTimeout(function () {
      toast.classList.remove('show');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }, 2400);
  }

  /**
   * クリップボードへのコピー（file://環境でも動作するようフォールバック付き）
   */
  async function copyToClipboard(text) {
    if (!text) {
      showToast('コピーする内容がありません。', 'error');
      return false;
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (err) {
        // file:// 制約等で失敗した場合はフォールバックを実行
      }
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (err) {
      console.error('Clipboard copy failed:', err);
      return false;
    }
  }

  function applyMode(mode) {
    const normalizedMode = mode === 'writing' ? 'writing' : 'normal';
    document.body.dataset.mode = normalizedMode;
    dom.modeToggleBtn.textContent =
      normalizedMode === 'writing' ? '通常モードへ切替' : '執筆モードへ切替';
    state.prefs.mode = normalizedMode;
    Storage.savePrefs(state.prefs);
  }

  function applyTheme(theme) {
    const normalizedTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalizedTheme);
    dom.themeToggleBtn.textContent =
      normalizedTheme === 'dark' ? 'ライトモード' : 'ダークモード';
    state.prefs.theme = normalizedTheme;
    Storage.savePrefs(state.prefs);
  }

  function truncateOptionLabel(text, maxLen) {
    if (text.length <= maxLen) return text;
    return text.slice(0, maxLen) + '…';
  }

  function seedHistoryFromMemos() {
    const sorted = sortMemos(state.memos);
    const maxHistory = CONFIG.HISTORY_MAX_ITEMS || 30;
    let changed = false;

    ['environment', 'tracks'].forEach(function (kind) {
      const bucket = state.presetsStore[kind];
      const existing = new Set(bucket.history);
      for (let i = 0; i < sorted.length; i++) {
        const val = String(sorted[i][kind] || '').trim();
        if (!val || existing.has(val)) continue;
        if (bucket.history.length >= maxHistory) break;
        bucket.history.push(val);
        existing.add(val);
        changed = true;
      }
    });

    if (changed) {
      Storage.savePresetsStore(state.presetsStore);
    }
  }

  function recordFieldHistory(kind, rawValue) {
    const val = String(rawValue || '').trim();
    if (!val || !state.presetsStore[kind]) return;
    const maxHistory = CONFIG.HISTORY_MAX_ITEMS || 30;
    const list = state.presetsStore[kind].history.filter(function (item) {
      return item !== val;
    });
    list.unshift(val);
    state.presetsStore[kind].history = list.slice(0, maxHistory);
  }

  function updatePresetDeleteButton(kind) {
    const ui = dom.presetUi[kind];
    if (!ui) return;
    ui.delBtn.hidden = !ui.select.value.startsWith('preset::');
  }

  function renderPresetControls(kind, preferredPresetValue) {
    const ui = dom.presetUi[kind];
    const bucket = state.presetsStore[kind];
    if (!ui || !bucket) return;

    const prevValue =
      preferredPresetValue !== undefined
        ? preferredPresetValue
          ? 'preset::' + preferredPresetValue
          : ''
        : ui.select.value;

    // 1. datalist（プリセット優先＋過去履歴を重複除外で補完候補に提供）
    ui.datalist.innerHTML = '';
    const seen = new Set();
    bucket.presets.concat(bucket.history).forEach(function (val) {
      if (!val || seen.has(val)) return;
      seen.add(val);
      const opt = document.createElement('option');
      opt.value = val;
      ui.datalist.appendChild(opt);
    });

    // 2. select（登録プリセット＋最近の入力履歴）
    ui.select.innerHTML = '';
    const placeholderOpt = document.createElement('option');
    placeholderOpt.value = '';
    placeholderOpt.textContent =
      bucket.presets.length > 0 || bucket.history.length > 0
        ? 'プリセット／履歴...'
        : 'プリセット未登録';
    ui.select.appendChild(placeholderOpt);

    if (bucket.presets.length > 0) {
      const presetGroup = document.createElement('optgroup');
      presetGroup.label = '登録プリセット';
      bucket.presets.forEach(function (val) {
        const opt = document.createElement('option');
        opt.value = 'preset::' + val;
        opt.textContent = '★ ' + truncateOptionLabel(val, 36);
        presetGroup.appendChild(opt);
      });
      ui.select.appendChild(presetGroup);
    }

    const presetSet = new Set(bucket.presets);
    const historyOnly = bucket.history.filter(function (val) {
      return !presetSet.has(val);
    });
    if (historyOnly.length > 0) {
      const histGroup = document.createElement('optgroup');
      histGroup.label = '最近の入力履歴';
      historyOnly.forEach(function (val) {
        const opt = document.createElement('option');
        opt.value = 'history::' + val;
        opt.textContent = truncateOptionLabel(val, 38);
        histGroup.appendChild(opt);
      });
      ui.select.appendChild(histGroup);
    }

    // 以前の選択値が残っていれば復元
    const validValues = Array.from(ui.select.options).map(function (o) {
      return o.value;
    });
    ui.select.value = validValues.includes(prevValue) ? prevValue : '';
    updatePresetDeleteButton(kind);
  }

  function renderAllPresetControls() {
    renderPresetControls('environment', '');
    renderPresetControls('tracks', '');
  }

  function handlePresetSelectChange(kind) {
    const ui = dom.presetUi[kind];
    if (!ui) return;
    const raw = ui.select.value;
    updatePresetDeleteButton(kind);
    if (!raw) return;

    const value = raw.startsWith('preset::')
      ? raw.slice('preset::'.length)
      : raw.startsWith('history::')
        ? raw.slice('history::'.length)
        : raw;

    // 案A：選択したプリセット／履歴で入力欄を置き換える
    ui.input.value = value;
    handleFormInput();
  }

  function handleAddPreset(kind) {
    const ui = dom.presetUi[kind];
    const bucket = state.presetsStore[kind];
    if (!ui || !bucket) return;

    const val = String(ui.input.value || '').trim();
    if (!val) {
      showToast(`${ui.label}を入力してからプリセット登録してください。`, 'error');
      ui.input.focus();
      return;
    }

    if (bucket.presets.includes(val)) {
      renderPresetControls(kind, val);
      showToast(`その${ui.label}はすでにプリセット登録済みです。`);
      return;
    }

    bucket.presets.unshift(val);
    Storage.savePresetsStore(state.presetsStore);
    renderPresetControls(kind, val);
    showToast(`${ui.label}をプリセットに登録しました。`, 'success');
  }

  function handleDeletePreset(kind) {
    const ui = dom.presetUi[kind];
    const bucket = state.presetsStore[kind];
    if (!ui || !bucket) return;

    const raw = ui.select.value;
    if (!raw.startsWith('preset::')) return;
    const target = raw.slice('preset::'.length);

    const ok = global.confirm(
      `プリセット「${target}」を削除しますか？`
    );
    if (!ok) return;

    bucket.presets = bucket.presets.filter(function (item) {
      return item !== target;
    });
    Storage.savePresetsStore(state.presetsStore);
    renderPresetControls(kind, '');
    showToast(`${ui.label}プリセットを削除しました。`, 'success');
  }

  function updateSoundSignatureSubControls() {
    const val = dom.fields.fieldSoundSignature.value;
    dom.fields.fieldSoundSignatureDetail.hidden = val !== 'ドンシャリ';
    dom.fields.fieldSoundSignatureCustom.hidden = val !== 'その他';
  }

  function renderComparisonItems(focusIndex) {
    if (!Array.isArray(state.currentMemo.comparisonItems) || state.currentMemo.comparisonItems.length === 0) {
      state.currentMemo.comparisonItems = [{ model: '', note: '' }];
    }

    dom.comparisonItemsList.innerHTML = '';
    const items = state.currentMemo.comparisonItems;

    items.forEach(function (item, idx) {
      const card = document.createElement('div');
      card.className = 'comparison-item-card';

      const head = document.createElement('div');
      head.className = 'comparison-item-head';

      const modelInput = document.createElement('input');
      modelInput.type = 'text';
      modelInput.className = 'comparison-item-model';
      modelInput.value = item.model || '';
      modelInput.placeholder = `比較機種名 ${idx + 1}（例：AirPods Pro 2）`;
      modelInput.setAttribute('aria-label', `比較機種名 ${idx + 1}`);

      modelInput.addEventListener('input', function () {
        state.currentMemo.comparisonItems[idx].model = modelInput.value;
        state.currentMemo.comparison = '';
        markDirtyAndRefresh();
      });

      head.appendChild(modelInput);

      if (items.length > 1) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'outline btn-xs btn-danger';
        removeBtn.textContent = '削除';
        removeBtn.setAttribute('aria-label', `比較機種 ${idx + 1} を削除`);
        removeBtn.addEventListener('click', function () {
          state.currentMemo.comparisonItems.splice(idx, 1);
          state.currentMemo.comparison = '';
          renderComparisonItems();
          markDirtyAndRefresh();
        });
        head.appendChild(removeBtn);
      }

      const noteTextarea = document.createElement('textarea');
      noteTextarea.className = 'comparison-item-note';
      noteTextarea.rows = 3;
      noteTextarea.value = item.note || '';
      noteTextarea.placeholder = '比較試聴機種との音質・定位・装着感などの違い';
      noteTextarea.setAttribute('aria-label', `比較機種 ${idx + 1} との違い`);

      noteTextarea.addEventListener('input', function () {
        state.currentMemo.comparisonItems[idx].note = noteTextarea.value;
        state.currentMemo.comparison = '';
        markDirtyAndRefresh();
      });

      card.appendChild(head);
      card.appendChild(noteTextarea);
      dom.comparisonItemsList.appendChild(card);

      if (focusIndex === idx) {
        modelInput.focus();
      }
    });
  }

  function updateSaveStatusUI() {
    if (state.isDirty) {
      dom.saveStatusBadge.textContent = state.isRestoredDraft
        ? '下書き復元（未保存）'
        : '未保存（下書き自動保存）';
      dom.saveStatusBadge.className = 'status-badge status-dirty';
    } else if (state.currentMemo.id) {
      dom.saveStatusBadge.textContent = '保存済み';
      dom.saveStatusBadge.className = 'status-badge status-saved';
    } else {
      dom.saveStatusBadge.textContent = '新規作成中';
      dom.saveStatusBadge.className = 'status-badge status-saved';
    }

    dom.deleteMemoBtn.hidden = !state.currentMemo.id;
    dom.draftBanner.hidden = !state.isRestoredDraft;
  }

  function loadMemoIntoForm(memo) {
    state.currentMemo = Storage.normalizeMemo(memo);
    FORM_FIELD_MAP.forEach(function (pair) {
      const el = dom.fields[pair[0]];
      if (el) {
        el.value = state.currentMemo[pair[1]] || '';
      }
    });
    updateSoundSignatureSubControls();
    renderComparisonItems();
    renderAllPresetControls();
    state.copiedThreadSignatures.clear();
    updateSaveStatusUI();
    renderMemoList();
    if (dom.outputModal.open) {
      renderOutputModal();
    }
  }

  function readFormIntoCurrentMemo() {
    FORM_FIELD_MAP.forEach(function (pair) {
      const el = dom.fields[pair[0]];
      if (el) {
        state.currentMemo[pair[1]] = el.value;
      }
    });
  }

  function scheduleDraftSave() {
    if (state.draftTimer) {
      clearTimeout(state.draftTimer);
    }
    state.draftTimer = setTimeout(function () {
      Storage.saveDraft(state.currentMemo.id, state.currentMemo);
    }, 250);
  }

  function markDirtyAndRefresh() {
    state.isDirty = true;
    updateSaveStatusUI();
    scheduleDraftSave();
    if (dom.outputModal.open) {
      renderOutputModal();
    }
  }

  function handleFormInput() {
    readFormIntoCurrentMemo();
    updateSoundSignatureSubControls();
    markDirtyAndRefresh();
  }

  function confirmDiscardIfDirty() {
    if (!state.isDirty) return true;
    return global.confirm(
      '未保存の変更があります。破棄して移動してもよろしいですか？'
    );
  }

  function sortMemos(memos) {
    return memos.slice().sort(function (a, b) {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }

  /**
   * キーワード検索対象：機種名・比較試聴機種・試聴メモ・清書本文・タグ・X用短文
   */
  function buildSearchHaystack(memo) {
    const parts = [
      memo.modelName,
      memo.comparedModels,
      memo.tags,
      memo.rawMemo,
      Formatter.getSoundSignatureDisplay(memo),
      memo.intro,
      memo.summary,
      memo.fitAndIsolationRating && memo.fitAndIsolationRating !== '指定なし'
        ? memo.fitAndIsolationRating
        : '',
      memo.fitAndIsolation,
      memo.comparison,
      memo.drivingAndNotes,
      memo.xShortPost,
    ];

    if (Array.isArray(memo.comparisonItems)) {
      memo.comparisonItems.forEach(function (item) {
        if (item && typeof item === 'object') {
          parts.push(item.model || '');
          parts.push(item.note || '');
        }
      });
    }

    CONFIG.RATED_SECTIONS.forEach(function (sec) {
      if (memo[sec.ratingField] && memo[sec.ratingField] !== '指定なし') {
        parts.push(memo[sec.ratingField]);
      }
      parts.push(memo[sec.textField]);
    });

    return parts.join('\n').toLowerCase();
  }

  function getFilteredMemos() {
    const query = state.searchQuery.trim().toLowerCase();
    const keywords = query ? query.split(/[\s\u3000]+/).filter(Boolean) : [];
    const cat = state.categoryFilter;

    return sortMemos(state.memos).filter(function (memo) {
      if (cat && memo.category !== cat) {
        return false;
      }
      if (keywords.length === 0) {
        return true;
      }
      const haystack = buildSearchHaystack(memo);
      return keywords.every(function (kw) {
        return haystack.includes(kw);
      });
    });
  }

  function renderMemoList() {
    const filtered = getFilteredMemos();
    const total = state.memos.length;

    dom.memoCountLabel.textContent =
      filtered.length === total
        ? `${total}件`
        : `${filtered.length} / ${total}件`;

    dom.memoList.innerHTML = '';

    if (filtered.length === 0) {
      dom.emptyListMessage.hidden = false;
      dom.emptyListMessage.textContent =
        total === 0
          ? 'まだ保存されたメモがありません。'
          : '検索条件に一致するメモがありません。';
      return;
    }

    dom.emptyListMessage.hidden = true;

    filtered.forEach(function (memo) {
      const li = document.createElement('li');
      li.className = 'memo-item';
      if (state.currentMemo.id && memo.id === state.currentMemo.id) {
        li.classList.add('active');
      }
      li.tabIndex = 0;

      const top = document.createElement('div');
      top.className = 'memo-item-top';

      const title = document.createElement('div');
      title.className = 'memo-item-title';
      title.textContent = memo.modelName || '（機種名未入力）';
      top.appendChild(title);

      const meta = document.createElement('div');
      meta.className = 'memo-item-meta';

      const dateSpan = document.createElement('span');
      dateSpan.textContent = memo.date || '';

      const catSpan = document.createElement('span');
      catSpan.className = 'memo-cat-pill';
      catSpan.textContent = memo.category || 'その他';

      meta.appendChild(dateSpan);
      meta.appendChild(catSpan);

      li.appendChild(top);
      li.appendChild(meta);

      if (memo.tags && memo.tags.trim()) {
        const tagsDiv = document.createElement('div');
        tagsDiv.className = 'memo-item-tags';
        tagsDiv.textContent = `タグ: ${memo.tags}`;
        li.appendChild(tagsDiv);
      }

      function selectMemo() {
        if (state.currentMemo.id === memo.id && !state.isDirty) {
          return;
        }
        if (!confirmDiscardIfDirty()) return;
        Storage.clearDraft();
        state.isDirty = false;
        state.isRestoredDraft = false;
        loadMemoIntoForm(memo);
      }

      li.addEventListener('click', selectMemo);
      li.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectMemo();
        }
      });

      dom.memoList.appendChild(li);
    });
  }

  function handleSaveMemo() {
    readFormIntoCurrentMemo();
    const modelName = (state.currentMemo.modelName || '').trim();
    if (!modelName) {
      showToast('機種名は必須です。入力してから保存してください。', 'error');
      dom.fields.fieldModelName.focus();
      return false;
    }

    state.currentMemo.modelName = modelName;
    if (!state.currentMemo.date) {
      state.currentMemo.date = AudioMemo.getTodayDateString();
      dom.fields.fieldDate.value = state.currentMemo.date;
    }

    const now = new Date().toISOString();
    const isNew = !state.currentMemo.id;
    state.currentMemo.comparison = '';
    if (isNew) {
      state.currentMemo.id = Storage.generateId();
      state.currentMemo.createdAt = now;
      state.currentMemo.updatedAt = now;
      state.memos.push(Storage.normalizeMemo(state.currentMemo));
    } else {
      state.currentMemo.updatedAt = now;
      const idx = state.memos.findIndex(function (m) {
        return m.id === state.currentMemo.id;
      });
      if (idx >= 0) {
        state.memos[idx] = Storage.normalizeMemo(state.currentMemo);
      } else {
        if (!state.currentMemo.createdAt) state.currentMemo.createdAt = now;
        state.memos.push(Storage.normalizeMemo(state.currentMemo));
      }
    }

    const saved = Storage.saveMemos(state.memos);
    if (!saved) {
      showToast('ブラウザの保存領域への書き込みに失敗しました。', 'error');
      return false;
    }

    if (state.draftTimer) {
      clearTimeout(state.draftTimer);
      state.draftTimer = null;
    }
    Storage.clearDraft();

    // 試聴環境・試聴曲の入力履歴を自動記憶
    recordFieldHistory('environment', state.currentMemo.environment);
    recordFieldHistory('tracks', state.currentMemo.tracks);
    Storage.savePresetsStore(state.presetsStore);
    renderPresetControls('environment');
    renderPresetControls('tracks');

    state.isDirty = false;
    state.isRestoredDraft = false;
    updateSaveStatusUI();
    renderMemoList();
    showToast(isNew ? '新規メモを保存しました。' : 'メモを上書き保存しました。', 'success');
    return true;
  }

  function handleNewMemo() {
    if (!confirmDiscardIfDirty()) return;
    Storage.clearDraft();
    state.isDirty = false;
    state.isRestoredDraft = false;
    loadMemoIntoForm(AudioMemo.createEmptyMemo());
    dom.fields.fieldModelName.focus();
  }

  function handleDeleteMemo() {
    if (!state.currentMemo.id) return;
    const targetName = state.currentMemo.modelName || 'このメモ';
    const ok = global.confirm(
      `「${targetName}」を削除しますか？\nこの操作は取り消せません。`
    );
    if (!ok) return;

    state.memos = state.memos.filter(function (m) {
      return m.id !== state.currentMemo.id;
    });
    Storage.saveMemos(state.memos);
    Storage.clearDraft();
    state.isDirty = false;
    state.isRestoredDraft = false;

    const sorted = sortMemos(state.memos);
    if (sorted.length > 0) {
      loadMemoIntoForm(sorted[0]);
    } else {
      loadMemoIntoForm(AudioMemo.createEmptyMemo());
    }
    showToast('メモを削除しました。', 'success');
  }

  function handleDiscardDraft() {
    const ok = global.confirm('復元した未保存の下書きを破棄しますか？');
    if (!ok) return;

    Storage.clearDraft();
    state.isDirty = false;
    state.isRestoredDraft = false;

    const existing = state.currentMemo.id
      ? state.memos.find(function (m) {
          return m.id === state.currentMemo.id;
        })
      : null;

    if (existing) {
      loadMemoIntoForm(existing);
    } else {
      const sorted = sortMemos(state.memos);
      loadMemoIntoForm(sorted.length > 0 ? sorted[0] : AudioMemo.createEmptyMemo());
    }
    showToast('下書きを破棄しました。');
  }

  function handleExportJson() {
    const json = Storage.buildExportJson(state.memos, state.presetsStore);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = AudioMemo.getTodayDateString().replace(/-/g, '');
    a.href = url;
    a.download = `audio-review-memos-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`全${state.memos.length}件（プリセット含む）をJSON書き出ししました。`, 'success');
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const bundle = Storage.parseImportBundle(String(e.target.result || ''));
        const imported = bundle.memos;
        const ok = global.confirm(
          `読み込んだ ${imported.length} 件のデータで、現在の保存済みメモ（${state.memos.length} 件）を置き換えますか？`
        );
        if (!ok) return;

        state.memos = imported;
        Storage.saveMemos(state.memos);

        if (bundle.presets) {
          state.presetsStore = bundle.presets;
          Storage.savePresetsStore(state.presetsStore);
        }
        seedHistoryFromMemos();
        renderAllPresetControls();

        Storage.clearDraft();
        state.isDirty = false;
        state.isRestoredDraft = false;

        const sorted = sortMemos(state.memos);
        loadMemoIntoForm(sorted.length > 0 ? sorted[0] : AudioMemo.createEmptyMemo());
        showToast(`${imported.length}件のメモを読み込みました。`, 'success');
      } catch (err) {
        showToast(err.message || 'JSONの読み込みに失敗しました。', 'error');
      } finally {
        dom.importFileInput.value = '';
      }
    };
    reader.onerror = function () {
      showToast('ファイルの読み込みに失敗しました。', 'error');
      dom.importFileInput.value = '';
    };
    reader.readAsText(file, 'utf-8');
  }

  // ===== 出力モーダル関連 =====

  function setActiveOutputTab(tabName) {
    const valid = ['x', 'plain', 'blog'].includes(tabName) ? tabName : 'x';
    state.prefs.activeTab = valid;
    Storage.savePrefs(state.prefs);

    dom.tabBtns.forEach(function (btn) {
      const isSelected = btn.dataset.tab === valid;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    });

    dom.tabPanelX.hidden = valid !== 'x';
    dom.tabPanelPlain.hidden = valid !== 'plain';
    dom.tabPanelBlog.hidden = valid !== 'blog';
  }

  function renderXShortSection() {
    const includeHashtags = dom.optIncludeHashtags.checked;
    const hashtags = includeHashtags
      ? Formatter.formatHashtags(state.currentMemo.tags)
      : '';

    if (includeHashtags) {
      dom.xShortHashtagPreview.hidden = false;
      dom.xShortHashtagPreview.textContent = hashtags
        ? `付与されるハッシュタグ：${hashtags}`
        : '※タグ欄が未入力（または記号のみ）のため、ハッシュタグは付与されません。';
    } else {
      dom.xShortHashtagPreview.hidden = true;
    }

    const finalText = Formatter.buildXShortFinalText(
      state.currentMemo.xShortPost,
      state.currentMemo.tags,
      includeHashtags
    );
    const weight = Formatter.countXWeight(finalText);
    const maxWeight = CONFIG.X_MAX_WEIGHT;
    const remaining = maxWeight - weight;
    const isOver = remaining < 0;

    if (isOver) {
      dom.xShortCounter.textContent = `${Math.abs(remaining)} 超過（${weight} / ${maxWeight}）`;
      dom.xShortCounter.classList.add('over-limit');
      dom.xShortOverWarning.hidden = false;
    } else {
      dom.xShortCounter.textContent = `残り ${remaining}（${weight} / ${maxWeight}）`;
      dom.xShortCounter.classList.remove('over-limit');
      dom.xShortOverWarning.hidden = true;
    }

    const hasContent = finalText.trim().length > 0;
    dom.openXIntentBtn.disabled = isOver || !hasContent;
  }

  function renderXThreadSection() {
    const includeMeta = dom.optIncludeMeta.checked;
    const includeHashtags = dom.optIncludeHashtags.checked;
    const posts = Formatter.buildXThread(state.currentMemo, {
      includeMeta: includeMeta,
      includeHashtags: includeHashtags,
    });

    dom.xThreadSummary.textContent = `${posts.length}投稿`;
    dom.xThreadList.innerHTML = '';

    if (posts.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'thread-empty';
      empty.textContent = 'レビュー清書セクションにテキストを入力すると、ここに自動分割結果が表示されます。';
      dom.xThreadList.appendChild(empty);
      return;
    }

    posts.forEach(function (post) {
      const signature = `${post.index}/${post.total}::${post.text}`;
      const isCopied = state.copiedThreadSignatures.has(signature);

      const card = document.createElement('div');
      card.className = 'thread-card' + (isCopied ? ' copied' : '');

      const head = document.createElement('div');
      head.className = 'thread-card-head';

      const meta = document.createElement('div');
      meta.className = 'thread-card-meta';

      const numSpan = document.createElement('span');
      numSpan.textContent = `投稿 ${post.index} / ${post.total}`;

      const weightSpan = document.createElement('span');
      weightSpan.className = 'char-counter' + (post.isOver ? ' over-limit' : '');
      weightSpan.textContent = `${post.weight} / ${post.maxWeight}`;

      meta.appendChild(numSpan);
      meta.appendChild(weightSpan);

      if (isCopied) {
        const badge = document.createElement('span');
        badge.className = 'copied-badge';
        badge.textContent = 'コピー済み';
        meta.appendChild(badge);
      }

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = isCopied ? 'outline secondary btn-xs' : 'outline btn-xs';
      copyBtn.textContent = isCopied ? '再コピー ✓' : 'コピー';

      copyBtn.addEventListener('click', async function () {
        const ok = await copyToClipboard(post.text);
        if (ok) {
          state.copiedThreadSignatures.add(signature);
          renderXThreadSection();
          showToast(`投稿 ${post.index}/${post.total} をコピーしました。`, 'success');
        } else {
          showToast('コピーに失敗しました。', 'error');
        }
      });

      head.appendChild(meta);
      head.appendChild(copyBtn);

      const body = document.createElement('pre');
      body.className = 'thread-card-body';
      body.textContent = post.text;

      card.appendChild(head);
      card.appendChild(body);
      dom.xThreadList.appendChild(card);
    });
  }

  function renderPlainAndBlogSections() {
    const includeMeta = dom.optIncludeMeta.checked;

    const plainText = Formatter.buildPlainText(state.currentMemo, includeMeta);
    dom.plainPreview.textContent =
      plainText || '（出力対象となる清書内容がまだ入力されていません）';
    dom.plainCharCount.textContent = `文字数：${plainText.length}文字`;

    const blogText = Formatter.buildBlogMarkdown(state.currentMemo, includeMeta);
    dom.blogPreview.textContent =
      blogText || '（機種名または清書内容を入力するとMarkdownプレビューが表示されます）';
    dom.blogCharCount.textContent = `文字数：${blogText.length}文字`;
  }

  function renderOutputModal() {
    readFormIntoCurrentMemo();
    dom.outputModalModelName.textContent =
      (state.currentMemo.modelName || '').trim() || '機種名未入力';
    renderXShortSection();
    renderXThreadSection();
    renderPlainAndBlogSections();
  }

  function openOutputModal() {
    renderOutputModal();
    if (typeof dom.outputModal.showModal === 'function') {
      if (!dom.outputModal.open) {
        dom.outputModal.showModal();
      }
    } else {
      dom.outputModal.setAttribute('open', '');
    }
  }

  function closeOutputModal() {
    if (typeof dom.outputModal.close === 'function' && dom.outputModal.open) {
      dom.outputModal.close();
    } else {
      dom.outputModal.removeAttribute('open');
    }
  }

  function handleImportSummaryToX() {
    readFormIntoCurrentMemo();
    const modelName = (state.currentMemo.modelName || '').trim();
    const summary = (state.currentMemo.summary || '').trim();

    if (!modelName && !summary) {
      showToast('機種名と総評がどちらも未入力です。', 'error');
      return;
    }

    const existingShort = (dom.fields.fieldXShortPost.value || '').trim();
    if (existingShort) {
      const ok = global.confirm(
        'X用短文欄にはすでに入力があります。機種名と総評で上書きしますか？'
      );
      if (!ok) return;
    }

    let importedText = '';
    if (modelName && summary) {
      importedText = `【${modelName}】\n${summary}`;
    } else if (modelName) {
      importedText = `【${modelName}】`;
    } else {
      importedText = summary;
    }

    dom.fields.fieldXShortPost.value = importedText;
    handleFormInput();
    showToast('総評からX用短文に取り込みました。', 'success');
  }

  function bindEvents() {
    // モード切替
    dom.modeToggleBtn.addEventListener('click', function () {
      const next = document.body.dataset.mode === 'writing' ? 'normal' : 'writing';
      applyMode(next);
    });

    // ダーク／ライトモード切替
    dom.themeToggleBtn.addEventListener('click', function () {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // 保存・新規・削除・下書き破棄
    dom.saveMemoBtn.addEventListener('click', handleSaveMemo);
    dom.newMemoBtn.addEventListener('click', handleNewMemo);
    dom.deleteMemoBtn.addEventListener('click', handleDeleteMemo);
    dom.discardDraftBtn.addEventListener('click', handleDiscardDraft);

    // フォームsubmit防止（Enterキー誤送信防止）
    dom.memoForm.addEventListener('submit', function (e) {
      e.preventDefault();
    });

    // 管理・環境情報の折りたたみ
    dom.toggleMetaBtn.addEventListener('click', function () {
      const isHidden = dom.metaFieldsContainer.hidden;
      dom.metaFieldsContainer.hidden = !isHidden;
      dom.toggleMetaBtn.textContent = isHidden ? '折りたたむ' : '展開する';
      dom.toggleMetaBtn.setAttribute('aria-expanded', String(isHidden));
    });

    // 全入力フィールドの変更監視
    FORM_FIELD_MAP.forEach(function (pair) {
      const el = dom.fields[pair[0]];
      if (!el) return;
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, handleFormInput);
    });

    // 試聴環境・試聴曲のプリセット・履歴操作
    ['environment', 'tracks'].forEach(function (kind) {
      const ui = dom.presetUi[kind];
      ui.select.addEventListener('change', function () {
        handlePresetSelectChange(kind);
      });
      ui.addBtn.addEventListener('click', function () {
        handleAddPreset(kind);
      });
      ui.delBtn.addEventListener('click', function () {
        handleDeletePreset(kind);
      });
    });

    // 比較機種の追加ボタン
    dom.addComparisonItemBtn.addEventListener('click', function () {
      if (!Array.isArray(state.currentMemo.comparisonItems)) {
        state.currentMemo.comparisonItems = [];
      }
      state.currentMemo.comparisonItems.push({ model: '', note: '' });
      const newIndex = state.currentMemo.comparisonItems.length - 1;
      renderComparisonItems(newIndex);
      markDirtyAndRefresh();
    });

    // 検索・カテゴリ絞込
    dom.searchInput.addEventListener('input', function () {
      state.searchQuery = dom.searchInput.value;
      renderMemoList();
    });

    dom.categoryFilter.addEventListener('change', function () {
      state.categoryFilter = dom.categoryFilter.value;
      renderMemoList();
    });

    // バックアップ（JSONエクスポート／インポート）
    dom.exportJsonBtn.addEventListener('click', handleExportJson);
    dom.importJsonBtn.addEventListener('click', function () {
      dom.importFileInput.click();
    });
    dom.importFileInput.addEventListener('change', function () {
      if (dom.importFileInput.files && dom.importFileInput.files[0]) {
        handleImportFile(dom.importFileInput.files[0]);
      }
    });

    // 出力モーダル開閉
    dom.openOutputBtn.addEventListener('click', openOutputModal);
    dom.closeOutputBtn.addEventListener('click', closeOutputModal);
    dom.outputModal.addEventListener('click', function (e) {
      if (e.target === dom.outputModal) {
        closeOutputModal();
      }
    });

    // 出力タブ切替
    dom.tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveOutputTab(btn.dataset.tab);
      });
    });

    // 出力オプションチェックボックス
    dom.optIncludeMeta.addEventListener('change', function () {
      state.prefs.includeMeta = dom.optIncludeMeta.checked;
      Storage.savePrefs(state.prefs);
      renderOutputModal();
    });

    dom.optIncludeHashtags.addEventListener('change', function () {
      state.prefs.includeHashtags = dom.optIncludeHashtags.checked;
      Storage.savePrefs(state.prefs);
      renderOutputModal();
    });

    // X用短文操作
    dom.importSummaryToXBtn.addEventListener('click', handleImportSummaryToX);

    dom.copyXShortBtn.addEventListener('click', async function () {
      const finalText = Formatter.buildXShortFinalText(
        state.currentMemo.xShortPost,
        state.currentMemo.tags,
        dom.optIncludeHashtags.checked
      );
      const ok = await copyToClipboard(finalText);
      if (ok) {
        showToast('X用短文をコピーしました。', 'success');
      } else if (finalText) {
        showToast('コピーに失敗しました。', 'error');
      }
    });

    dom.openXIntentBtn.addEventListener('click', function () {
      const finalText = Formatter.buildXShortFinalText(
        state.currentMemo.xShortPost,
        state.currentMemo.tags,
        dom.optIncludeHashtags.checked
      );
      const weight = Formatter.countXWeight(finalText);
      if (!finalText.trim() || weight > CONFIG.X_MAX_WEIGHT) {
        return;
      }
      const url = Formatter.buildXIntentUrl(finalText);
      global.open(url, '_blank', 'noopener,noreferrer');
    });

    // プレーンテキスト・ブログコピー
    dom.copyPlainBtn.addEventListener('click', async function () {
      const text = Formatter.buildPlainText(
        state.currentMemo,
        dom.optIncludeMeta.checked
      );
      const ok = await copyToClipboard(text);
      if (ok) {
        showToast('プレーンテキストをコピーしました。', 'success');
      } else if (text) {
        showToast('コピーに失敗しました。', 'error');
      }
    });

    dom.copyBlogBtn.addEventListener('click', async function () {
      const text = Formatter.buildBlogMarkdown(
        state.currentMemo,
        dom.optIncludeMeta.checked
      );
      const ok = await copyToClipboard(text);
      if (ok) {
        showToast('ブログ用Markdownをコピーしました。', 'success');
      } else if (text) {
        showToast('コピーに失敗しました。', 'error');
      }
    });

    // Ctrl+S / Cmd+S で保存
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveMemo();
      }
    });

    // 未保存のままページを閉じようとした場合の警告
    global.addEventListener('beforeunload', function (e) {
      if (state.isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  function init() {
    cacheDom();
    populateSelectOptions();

    // 設定を反映
    applyMode(state.prefs.mode);
    applyTheme(state.prefs.theme);
    dom.optIncludeMeta.checked = Boolean(state.prefs.includeMeta);
    dom.optIncludeHashtags.checked = Boolean(state.prefs.includeHashtags);
    setActiveOutputTab(state.prefs.activeTab);

    // データ読込
    state.memos = Storage.loadMemos();
    seedHistoryFromMemos();
    renderAllPresetControls();

    const draft = Storage.loadDraft();

    if (draft && draft.data) {
      state.isDirty = true;
      state.isRestoredDraft = true;
      loadMemoIntoForm(draft.data);
    } else {
      const sorted = sortMemos(state.memos);
      if (sorted.length > 0) {
        loadMemoIntoForm(sorted[0]);
      } else {
        loadMemoIntoForm(AudioMemo.createEmptyMemo());
      }
    }

    bindEvents();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
