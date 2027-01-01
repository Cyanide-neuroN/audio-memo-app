(function (global) {
  'use strict';

  const AudioMemo = (global.AudioMemo = global.AudioMemo || {});

  function generateId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return `memo_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  /**
   * 複数比較項目を正規化する（旧形式の comparison 文字列からの移行互換を含む）
   */
  function normalizeComparisonItems(rawItems, legacyComparison) {
    if (Array.isArray(rawItems) && rawItems.length > 0) {
      const normalized = rawItems
        .filter(function (item) {
          return item && typeof item === 'object';
        })
        .map(function (item) {
          return {
            model:
              typeof item.model === 'string'
                ? item.model
                : item.model !== undefined && item.model !== null
                  ? String(item.model)
                  : '',
            note:
              typeof item.note === 'string'
                ? item.note
                : item.note !== undefined && item.note !== null
                  ? String(item.note)
                  : '',
          };
        });
      if (normalized.length > 0) {
        return normalized;
      }
    }

    if (typeof legacyComparison === 'string' && legacyComparison.trim() !== '') {
      return [{ model: '', note: legacyComparison }];
    }

    return [{ model: '', note: '' }];
  }

  /**
   * 外部JSONや古い形式のデータを現行スキーマに正規化する（常に新しいオブジェクトを返す）
   */
  function normalizeMemo(raw) {
    const base = AudioMemo.createEmptyMemo();
    if (!raw || typeof raw !== 'object') {
      return base;
    }

    const result = {};
    Object.keys(base).forEach(function (key) {
      if (key === 'comparisonItems') {
        result.comparisonItems = normalizeComparisonItems(
          raw.comparisonItems,
          raw.comparison
        );
        return;
      }

      if (typeof raw[key] === 'string') {
        result[key] = raw[key];
      } else if (raw[key] !== undefined && raw[key] !== null) {
        result[key] = String(raw[key]);
      } else {
        result[key] = base[key];
      }
    });

    if (!AudioMemo.CONFIG.CATEGORIES.includes(result.category)) {
      result.category = 'その他';
    }
    if (!AudioMemo.CONFIG.SOUND_SIGNATURES.includes(result.soundSignature)) {
      result.soundSignature = '指定なし';
    }
    if (!AudioMemo.CONFIG.DONSHARI_DETAILS.includes(result.soundSignatureDetail)) {
      result.soundSignatureDetail = 'ドンシャリ';
    }
    if (!AudioMemo.CONFIG.FIT_ISOLATION_RATINGS.includes(result.fitAndIsolationRating)) {
      result.fitAndIsolationRating = '指定なし';
    }

    AudioMemo.CONFIG.RATED_SECTIONS.forEach(function (sec) {
      if (!AudioMemo.CONFIG.QUALITATIVE_RATINGS.includes(result[sec.ratingField])) {
        result[sec.ratingField] = '指定なし';
      }
    });

    if (!result.date) {
      result.date = AudioMemo.getTodayDateString();
    }

    return result;
  }

  function loadMemos() {
    try {
      const raw = global.localStorage.getItem(AudioMemo.CONFIG.STORAGE_KEYS.MEMOS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(function (item) {
        const normalized = normalizeMemo(item);
        if (!normalized.id) {
          normalized.id = generateId();
        }
        return normalized;
      });
    } catch (err) {
      console.error('Failed to load memos from LocalStorage:', err);
      return [];
    }
  }

  function saveMemos(memos) {
    try {
      global.localStorage.setItem(
        AudioMemo.CONFIG.STORAGE_KEYS.MEMOS,
        JSON.stringify(memos)
      );
      return true;
    } catch (err) {
      console.error('Failed to save memos to LocalStorage:', err);
      return false;
    }
  }

  function loadDraft() {
    try {
      const raw = global.localStorage.getItem(AudioMemo.CONFIG.STORAGE_KEYS.DRAFT);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.data) {
        return null;
      }
      return {
        memoId: typeof parsed.memoId === 'string' ? parsed.memoId : '',
        data: normalizeMemo(parsed.data),
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      };
    } catch (err) {
      console.error('Failed to load draft from LocalStorage:', err);
      return null;
    }
  }

  function saveDraft(memoId, memoData) {
    try {
      const payload = {
        memoId: memoId || '',
        data: normalizeMemo(memoData),
        savedAt: new Date().toISOString(),
      };
      global.localStorage.setItem(
        AudioMemo.CONFIG.STORAGE_KEYS.DRAFT,
        JSON.stringify(payload)
      );
      return true;
    } catch (err) {
      console.error('Failed to save draft to LocalStorage:', err);
      return false;
    }
  }

  function clearDraft() {
    try {
      global.localStorage.removeItem(AudioMemo.CONFIG.STORAGE_KEYS.DRAFT);
    } catch (err) {
      console.error('Failed to clear draft:', err);
    }
  }

  function loadPrefs() {
    const defaults = {
      mode: 'normal',
      theme: 'light',
      includeMeta: false,
      includeHashtags: false,
      activeTab: 'x',
    };
    try {
      const raw = global.localStorage.getItem(AudioMemo.CONFIG.STORAGE_KEYS.PREFS);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return Object.assign({}, defaults, parsed && typeof parsed === 'object' ? parsed : {});
    } catch (err) {
      return defaults;
    }
  }

  function savePrefs(prefs) {
    try {
      global.localStorage.setItem(
        AudioMemo.CONFIG.STORAGE_KEYS.PREFS,
        JSON.stringify(prefs)
      );
    } catch (err) {
      console.error('Failed to save preferences:', err);
    }
  }

  function normalizeStringList(list, maxLen) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const result = [];
    for (let i = 0; i < list.length; i++) {
      const val = typeof list[i] === 'string' ? list[i].trim() : '';
      if (!val || seen.has(val)) continue;
      seen.add(val);
      result.push(val);
      if (maxLen && result.length >= maxLen) break;
    }
    return result;
  }

  function createEmptyPresetsStore() {
    return {
      environment: { presets: [], history: [] },
      tracks: { presets: [], history: [] },
    };
  }

  function normalizePresetsStore(raw) {
    const empty = createEmptyPresetsStore();
    if (!raw || typeof raw !== 'object') {
      return empty;
    }
    const maxHistory = AudioMemo.CONFIG.HISTORY_MAX_ITEMS || 30;
    const envRaw = raw.environment && typeof raw.environment === 'object' ? raw.environment : {};
    const tracksRaw = raw.tracks && typeof raw.tracks === 'object' ? raw.tracks : {};
    return {
      environment: {
        presets: normalizeStringList(envRaw.presets),
        history: normalizeStringList(envRaw.history, maxHistory),
      },
      tracks: {
        presets: normalizeStringList(tracksRaw.presets),
        history: normalizeStringList(tracksRaw.history, maxHistory),
      },
    };
  }

  function loadPresetsStore() {
    try {
      const raw = global.localStorage.getItem(AudioMemo.CONFIG.STORAGE_KEYS.PRESETS);
      if (!raw) return createEmptyPresetsStore();
      return normalizePresetsStore(JSON.parse(raw));
    } catch (err) {
      console.error('Failed to load presets from LocalStorage:', err);
      return createEmptyPresetsStore();
    }
  }

  function savePresetsStore(store) {
    try {
      const normalized = normalizePresetsStore(store);
      global.localStorage.setItem(
        AudioMemo.CONFIG.STORAGE_KEYS.PRESETS,
        JSON.stringify(normalized)
      );
      return true;
    } catch (err) {
      console.error('Failed to save presets to LocalStorage:', err);
      return false;
    }
  }

  /**
   * 全データをJSON文字列として生成する（案A：プリセット・履歴も含める）
   */
  function buildExportJson(memos, presetsStore) {
    const payload = {
      app: 'audio-review-memo',
      version: 1,
      exportedAt: new Date().toISOString(),
      memos: memos,
      presets: normalizePresetsStore(presetsStore),
    };
    return JSON.stringify(payload, null, 2);
  }

  /**
   * JSONテキストを検証・パースしてメモ配列とプリセット（存在時のみ）を返す
   */
  function parseImportBundle(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (err) {
      throw new Error('JSONの形式が正しくありません。');
    }

    const list = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.memos)
        ? parsed.memos
        : null;

    if (!list) {
      throw new Error('メモデータ（配列）が見つかりませんでした。');
    }

    const now = new Date().toISOString();
    const memos = list
      .filter(function (item) {
        return item && typeof item === 'object';
      })
      .map(function (item) {
        const memo = normalizeMemo(item);
        if (!memo.id) memo.id = generateId();
        if (!memo.createdAt) memo.createdAt = now;
        if (!memo.updatedAt) memo.updatedAt = now;
        return memo;
      });

    const hasPresets =
      parsed &&
      !Array.isArray(parsed) &&
      parsed.presets &&
      typeof parsed.presets === 'object';

    return {
      memos: memos,
      presets: hasPresets ? normalizePresetsStore(parsed.presets) : null,
    };
  }

  /**
   * 後方互換用：メモ配列のみを返す
   */
  function parseImportJson(jsonText) {
    return parseImportBundle(jsonText).memos;
  }

  AudioMemo.Storage = {
    generateId: generateId,
    normalizeMemo: normalizeMemo,
    loadMemos: loadMemos,
    saveMemos: saveMemos,
    loadDraft: loadDraft,
    saveDraft: saveDraft,
    clearDraft: clearDraft,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
    createEmptyPresetsStore: createEmptyPresetsStore,
    normalizePresetsStore: normalizePresetsStore,
    loadPresetsStore: loadPresetsStore,
    savePresetsStore: savePresetsStore,
    buildExportJson: buildExportJson,
    parseImportBundle: parseImportBundle,
    parseImportJson: parseImportJson,
  };
})(window);
