(function (global) {
  'use strict';

  const AudioMemo = (global.AudioMemo = global.AudioMemo || {});

  AudioMemo.CONFIG = {
    // X（旧Twitter）の1投稿あたりの重み上限（後から変更しやすいよう1か所で定義）
    X_MAX_WEIGHT: 280,
    // X仕様におけるURLの固定重み
    X_URL_WEIGHT: 23,
    // X投稿インテントのベースURL
    X_INTENT_BASE_URL: 'https://x.com/intent/post?text=',

    // LocalStorageキー
    STORAGE_KEYS: {
      MEMOS: 'audio_memo_app_memos_v1',
      DRAFT: 'audio_memo_app_draft_v1',
      PREFS: 'audio_memo_app_prefs_v1',
      PRESETS: 'audio_memo_app_presets_v1',
    },

    // 試聴環境・試聴曲の自動記憶（履歴）の上限件数
    HISTORY_MAX_ITEMS: 30,

    // カテゴリ選択肢
    CATEGORIES: [
      'イヤホン',
      'ヘッドホン',
      'TWS',
      'DAP',
      'アンプ・DAC',
      'ケーブル',
      'その他',
    ],

    // 音の傾向選択肢
    SOUND_SIGNATURES: [
      '指定なし',
      'フラット',
      '低音寄り',
      '高音寄り',
      'ドンシャリ',
      'カマボコ',
      'W字型',
      'その他',
    ],

    // 「ドンシャリ」選択時の詳細選択肢
    DONSHARI_DETAILS: [
      'ドンシャリ',
      '低音寄りのドンシャリ',
      '高音寄りのドンシャリ',
    ],

    // 定性評価プルダウン選択肢
    QUALITATIVE_RATINGS: [
      '指定なし',
      '悪い',
      'やや悪い',
      '普通',
      '良い',
      '素晴らしい',
    ],

    // 遮音性と装着感の二択評価選択肢（未選択・既存データ互換のため指定なしを含む）
    FIT_ISOLATION_RATINGS: [
      '指定なし',
      '良い',
      '悪い',
    ],

    // 定性評価付きレビューセクション定義
    RATED_SECTIONS: [
      {
        key: 'basicPerformance',
        label: '基本性能',
        ratingField: 'basicPerformanceRating',
        textField: 'basicPerformanceText',
        placeholder: '基本性能の要旨、全体的な完成度や実力など',
      },
      {
        key: 'resolution',
        label: '解像度',
        ratingField: 'resolutionRating',
        textField: 'resolutionText',
        placeholder: '細部の描写力、輪郭の明瞭さなど',
      },
      {
        key: 'separation',
        label: '分解能',
        ratingField: 'separationRating',
        textField: 'separationText',
        placeholder: '音の分離感、複数楽器の聞き分けやすさなど',
      },
      {
        key: 'bass',
        label: '低音域',
        ratingField: 'bassRating',
        textField: 'bassText',
        placeholder: '量感、アタック、リリース、ローエンドの伸び、ボワ付きなど',
      },
      {
        key: 'mid',
        label: '中音域',
        ratingField: 'midRating',
        textField: 'midText',
        placeholder: '癖、質感、声・楽器の表現力、音楽性とモニター適性など',
      },
      {
        key: 'treble',
        label: '高音域',
        ratingField: 'trebleRating',
        textField: 'trebleText',
        placeholder: 'サ行の刺さり、アタック、鋭さ、響き・抜け、残響感など',
      },
      {
        key: 'soundstage',
        label: '音場感',
        ratingField: 'soundstageRating',
        textField: 'soundstageText',
        placeholder: '広さ、定位の正確さ、距離感、立体感・上下表現、演出の傾向など',
      },
    ],
  };

  /**
   * ローカルタイムゾーンで本日の日付文字列（YYYY-MM-DD）を返す
   */
  AudioMemo.getTodayDateString = function () {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  /**
   * 新規メモの初期データを生成する
   */
  AudioMemo.createEmptyMemo = function () {
    return {
      id: '',
      date: AudioMemo.getTodayDateString(),
      modelName: '',
      category: 'イヤホン',
      environment: '',
      tracks: '',
      comparedModels: '',
      tags: '',
      rawMemo: '',
      soundSignature: '指定なし',
      soundSignatureDetail: 'ドンシャリ',
      soundSignatureCustom: '',
      basicPerformanceRating: '指定なし',
      basicPerformanceText: '',
      intro: '',
      resolutionRating: '指定なし',
      resolutionText: '',
      separationRating: '指定なし',
      separationText: '',
      bassRating: '指定なし',
      bassText: '',
      midRating: '指定なし',
      midText: '',
      trebleRating: '指定なし',
      trebleText: '',
      soundstageRating: '指定なし',
      soundstageText: '',
      fitAndIsolationRating: '指定なし',
      fitAndIsolation: '',
      comparison: '',
      comparisonItems: [{ model: '', note: '' }],
      drivingAndNotes: '',
      summary: '',
      xShortPost: '',
      createdAt: '',
      updatedAt: '',
    };
  };
})(window);
