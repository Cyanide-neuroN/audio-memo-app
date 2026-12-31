(function (global) {
  'use strict';

  const AudioMemo = (global.AudioMemo = global.AudioMemo || {});

  const graphemeSegmenter =
    typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('ja', { granularity: 'grapheme' })
      : null;

  function normalizeNewlines(text) {
    return String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }

  function trimText(text) {
    return normalizeNewlines(text).trim();
  }

  function splitGraphemes(text) {
    if (!text) return [];
    if (graphemeSegmenter) {
      const result = [];
      for (const item of graphemeSegmenter.segment(text)) {
        result.push(item.segment);
      }
      return result;
    }
    return Array.from(text);
  }

  /**
   * URLトークンと通常テキストに分割する（URL末尾の句読点や閉じ括弧はURL外へ分離）
   */
  function tokenizeUrls(text) {
    const tokens = [];
    const urlRegex = /https?:\/\/[^\s\u3000]+/g;
    let lastIndex = 0;
    let match;

    while ((match = urlRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
      }

      let rawUrl = match[0];
      let trailing = '';
      const trailingMatch = rawUrl.match(/[。、．，,.)）」』】\]!！?？]+$/);
      if (trailingMatch) {
        trailing = trailingMatch[0];
        rawUrl = rawUrl.slice(0, rawUrl.length - trailing.length);
      }

      if (rawUrl) {
        tokens.push({ type: 'url', value: rawUrl });
      }
      if (trailing) {
        tokens.push({ type: 'text', value: trailing });
      }
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < text.length) {
      tokens.push({ type: 'text', value: text.slice(lastIndex) });
    }

    return tokens;
  }

  function graphemeWeight(grapheme) {
    if (grapheme === '\n') return 1;
    if (grapheme.length === 1 && grapheme.charCodeAt(0) <= 0x7f) {
      return 1;
    }
    return 2;
  }

  /**
   * X仕様の重み付き文字数を計算する
   * - 全角文字・絵文字: 2
   * - 半角英数字・半角記号・改行: 1
   * - URL: 長さに関係なく23
   */
  function countXWeight(text) {
    const normalized = normalizeNewlines(text);
    if (!normalized) return 0;

    const tokens = tokenizeUrls(normalized);
    let weight = 0;
    for (const token of tokens) {
      if (token.type === 'url') {
        weight += AudioMemo.CONFIG.X_URL_WEIGHT;
      } else {
        const graphemes = splitGraphemes(token.value);
        for (const g of graphemes) {
          weight += graphemeWeight(g);
        }
      }
    }
    return weight;
  }

  /**
   * タグ欄のカンマ区切り文字列をX用ハッシュタグ文字列へ変換する
   * 空白・ハイフン等の記号を除去してハッシュタグが途切れないようにする
   */
  function formatHashtags(tagsText) {
    const raw = normalizeNewlines(tagsText);
    if (!raw.trim()) return '';

    const parts = raw.split(/[,、，\n]+/);
    const seen = new Set();
    const hashtags = [];

    for (const part of parts) {
      const stripped = part.trim().replace(/^[#＃]+/, '');
      // 英数字・日本語（ひらがな/カタカナ/漢字/長音符等）・アンダースコア以外を除去
      const cleaned = stripped.replace(/[^\p{L}\p{N}_]/gu, '');
      if (!cleaned) continue;
      if (seen.has(cleaned)) continue;
      seen.add(cleaned);
      hashtags.push(`#${cleaned}`);
    }

    return hashtags.join(' ');
  }

  function getSoundSignatureDisplay(memo) {
    if (!memo || !memo.soundSignature || memo.soundSignature === '指定なし') {
      return '';
    }
    if (memo.soundSignature === 'その他') {
      return trimText(memo.soundSignatureCustom);
    }
    if (memo.soundSignature === 'ドンシャリ') {
      return trimText(memo.soundSignatureDetail) || 'ドンシャリ';
    }
    return trimText(memo.soundSignature);
  }

  function formatRatedBody(rating, text) {
    const cleanRating = rating && rating !== '指定なし' ? rating : '';
    const cleanText = trimText(text);
    if (!cleanRating && !cleanText) return '';
    if (cleanRating && cleanText) return `${cleanRating}。${cleanText}`;
    if (cleanRating) return `${cleanRating}。`;
    return cleanText;
  }

  /**
   * 入力済みの比較項目配列を返す（旧 comparison 文字列のみの未正規化データにも対応）
   */
  function getFilledComparisonItems(memo) {
    if (!memo) return [];
    if (Array.isArray(memo.comparisonItems)) {
      const filled = [];
      for (const item of memo.comparisonItems) {
        if (!item || typeof item !== 'object') continue;
        const model = trimText(item.model);
        const note = trimText(item.note);
        if (model || note) {
          filled.push({ model: model, note: note });
        }
      }
      if (filled.length > 0) {
        return filled;
      }
    }

    const legacy = trimText(memo.comparison);
    if (legacy) {
      return [{ model: '', note: legacy }];
    }
    return [];
  }

  /**
   * プレーンテキスト用（およびXスレッド用）のセクション文字列配列を生成する
   * 試聴メモ（生メモ）は含めない。未入力セクションは自動除外する。
   */
  function buildPlainSections(memo, includeMeta) {
    if (!memo) return [];
    const sections = [];

    if (includeMeta) {
      const metaLines = [];
      const env = trimText(memo.environment);
      const tracks = trimText(memo.tracks);
      const compared = trimText(memo.comparedModels);
      if (env) metaLines.push(`試聴環境：${env}`);
      if (tracks) metaLines.push(`試聴曲：${tracks}`);
      if (compared) metaLines.push(`比較試聴機種：${compared}`);
      if (metaLines.length > 0) {
        sections.push(metaLines.join('\n'));
      }
    }

    // 案A：音の傾向は指定されている場合、先頭側に出力
    const signature = getSoundSignatureDisplay(memo);
    if (signature) {
      sections.push(`音の傾向：${signature}`);
    }

    const basicPerf = formatRatedBody(
      memo.basicPerformanceRating,
      memo.basicPerformanceText
    );
    if (basicPerf) {
      sections.push(`基本性能：\n${basicPerf}`);
    }

    const intro = trimText(memo.intro);
    if (intro) {
      sections.push(intro);
    }

    for (const sec of AudioMemo.CONFIG.RATED_SECTIONS) {
      if (sec.key === 'basicPerformance') continue;
      const body = formatRatedBody(memo[sec.ratingField], memo[sec.textField]);
      if (body) {
        sections.push(`${sec.label}：\n${body}`);
      }
    }

    const fit = formatRatedBody(memo.fitAndIsolationRating, memo.fitAndIsolation);
    if (fit) {
      sections.push(`遮音性と装着感：\n${fit}`);
    }

    const compItems = getFilledComparisonItems(memo);
    if (compItems.length > 0) {
      compItems.forEach(function (item, idx) {
        let block = '';
        if (item.model && item.note) {
          block = `【${item.model}】\n${item.note}`;
        } else if (item.model) {
          block = `【${item.model}】`;
        } else {
          block = item.note;
        }
        sections.push(idx === 0 ? `他機種との比較：\n${block}` : block);
      });
    }

    const driving = trimText(memo.drivingAndNotes);
    if (driving) {
      sections.push(driving);
    }

    const summary = trimText(memo.summary);
    if (summary) {
      sections.push(`総評：\n${summary}`);
    }

    return sections;
  }

  /**
   * プレーンテキスト用の整形全文を返す
   */
  function buildPlainText(memo, includeMeta) {
    return buildPlainSections(memo, includeMeta).join('\n\n');
  }

  /**
   * ブログ用（Markdown形式）の整形全文を返す
   */
  function buildBlogMarkdown(memo, includeMeta) {
    if (!memo) return '';
    const blocks = [];
    const modelName = trimText(memo.modelName);

    const metaList = [];
    if (includeMeta) {
      const env = trimText(memo.environment);
      const tracks = trimText(memo.tracks);
      const compared = trimText(memo.comparedModels);
      if (env) metaList.push(`- 試聴環境：${env}`);
      if (tracks) metaList.push(`- 試聴曲：${tracks}`);
      if (compared) metaList.push(`- 比較試聴機種：${compared}`);
    }

    const signature = getSoundSignatureDisplay(memo);
    if (signature) {
      blocks.push(`## 音の傾向\n${signature}`);
    }

    const basicPerf = formatRatedBody(
      memo.basicPerformanceRating,
      memo.basicPerformanceText
    );
    if (basicPerf) {
      blocks.push(`## 基本性能\n${basicPerf}`);
    }

    const intro = trimText(memo.intro);
    if (intro) {
      blocks.push(`## 導入\n${intro}`);
    }

    for (const sec of AudioMemo.CONFIG.RATED_SECTIONS) {
      if (sec.key === 'basicPerformance') continue;
      const body = formatRatedBody(memo[sec.ratingField], memo[sec.textField]);
      if (body) {
        blocks.push(`## ${sec.label}\n${body}`);
      }
    }

    const fit = formatRatedBody(memo.fitAndIsolationRating, memo.fitAndIsolation);
    if (fit) {
      blocks.push(`## 遮音性と装着感\n${fit}`);
    }

    const compItems = getFilledComparisonItems(memo);
    if (compItems.length > 0) {
      if (compItems.length === 1 && !compItems[0].model) {
        blocks.push(`## 他機種との比較\n${compItems[0].note}`);
      } else {
        const subBlocks = compItems.map(function (item) {
          if (item.model && item.note) {
            return `### ${item.model}\n${item.note}`;
          }
          if (item.model) {
            return `### ${item.model}`;
          }
          return item.note;
        });
        blocks.push(`## 他機種との比較\n\n${subBlocks.join('\n\n')}`);
      }
    }

    const driving = trimText(memo.drivingAndNotes);
    if (driving) {
      blocks.push(`## 駆動・その他メモ\n${driving}`);
    }

    const summary = trimText(memo.summary);
    if (summary) {
      blocks.push(`## 総評\n${summary}`);
    }

    if (!modelName && metaList.length === 0 && blocks.length === 0) {
      return '';
    }

    const parts = [];
    parts.push(`# ${modelName ? `${modelName} レビュー` : 'レビュー'}`);
    if (metaList.length > 0) {
      parts.push(metaList.join('\n'));
    }
    return parts.concat(blocks).join('\n\n');
  }

  /**
   * X用短文の最終テキスト（ハッシュタグ付与後）を生成する
   */
  function buildXShortFinalText(shortPost, tagsText, includeHashtags) {
    const body = normalizeNewlines(shortPost);
    const hasBody = body.trim().length > 0;
    const hashtags = includeHashtags ? formatHashtags(tagsText) : '';

    if (hasBody && hashtags) {
      return `${body.trimEnd()}\n${hashtags}`;
    }
    if (hasBody) {
      return body;
    }
    return hashtags;
  }

  /**
   * X投稿画面を開くURLを生成する
   */
  function buildXIntentUrl(finalText) {
    return `${AudioMemo.CONFIG.X_INTENT_BASE_URL}${encodeURIComponent(finalText || '')}`;
  }

  /**
   * 1つのセクション文字列を「改行」「句点（。）」単位の断片配列に分解する
   */
  function splitSectionBySentenceAndLine(sectionText) {
    const lines = sectionText.split('\n');
    const pieces = [];

    lines.forEach(function (line, lineIdx) {
      const suffixNewline = lineIdx < lines.length - 1 ? '\n' : '';
      if (!line) {
        if (suffixNewline) {
          pieces.push(suffixNewline);
        }
        return;
      }

      // 句点「。」で文を分割（句点は前の文に残す）
      const sentences = line.match(/[^。]+(?:。+)?/g) || [line];
      sentences.forEach(function (sentence, sIdx) {
        const isLastInLine = sIdx === sentences.length - 1;
        pieces.push(isLastInLine ? sentence + suffixNewline : sentence);
      });
    });

    return pieces;
  }

  /**
   * 単一の長い断片を上限重みに収まるよう文字単位（URLは分割しない）で分割する
   */
  function splitPieceByWeight(piece, maxBudget) {
    const effectiveBudget = Math.max(1, maxBudget);
    const tokens = tokenizeUrls(piece);
    const atomicUnits = [];

    for (const token of tokens) {
      if (token.type === 'url') {
        atomicUnits.push({ text: token.value, weight: AudioMemo.CONFIG.X_URL_WEIGHT });
      } else {
        for (const g of splitGraphemes(token.value)) {
          atomicUnits.push({ text: g, weight: graphemeWeight(g) });
        }
      }
    }

    const chunks = [];
    let current = '';
    let currentWeight = 0;

    for (const unit of atomicUnits) {
      if (current && currentWeight + unit.weight > effectiveBudget) {
        chunks.push(current);
        current = unit.text;
        currentWeight = unit.weight;
      } else {
        current += unit.text;
        currentWeight += unit.weight;
      }
    }

    if (current) {
      chunks.push(current);
    }
    return chunks;
  }

  /**
   * 清書全文をXスレッド用に自動分割する
   * 分割優先順位：セクション区切り → 句点・改行 → 文字単位
   * 短いセクションは上限内なら1投稿にまとめる
   * 1投稿目の末尾にハッシュタグ（ON時）、各投稿末尾に (1/N) 形式の番号を付与
   */
  function buildXThread(memo, options) {
    const opts = options || {};
    const maxWeight = AudioMemo.CONFIG.X_MAX_WEIGHT;
    const sections = buildPlainSections(memo, Boolean(opts.includeMeta));
    if (sections.length === 0) {
      return [];
    }

    const hashtags = opts.includeHashtags ? formatHashtags(memo.tags) : '';

    function getSuffix(postIndex, totalCount) {
      const indexPart = `\n(${postIndex}/${totalCount})`;
      if (postIndex === 1 && hashtags) {
        return `\n${hashtags}${indexPart}`;
      }
      return indexPart;
    }

    function getBudget(postIndex, totalEstimate) {
      const suffixWeight = countXWeight(getSuffix(postIndex, totalEstimate));
      return maxWeight - suffixWeight;
    }

    function packWithEstimate(totalEstimate) {
      const posts = [];
      let current = '';

      function flushCurrent() {
        const cleaned = current.replace(/\n+$/, '');
        if (cleaned) {
          posts.push(cleaned);
        }
        current = '';
      }

      // 1投稿目がハッシュタグだけで極端に逼迫する場合の安全ガード
      if (getBudget(1, totalEstimate) < 2) {
        posts.push('');
      }

      for (let sIdx = 0; sIdx < sections.length; sIdx++) {
        const section = sections[sIdx];
        const postNumber = posts.length + 1;
        const budget = getBudget(postNumber, totalEstimate);

        // 1. 既存の投稿にセクション丸ごと収まるならまとめる
        if (current) {
          const joined = `${current}\n\n${section}`;
          if (countXWeight(joined) <= budget) {
            current = joined;
            continue;
          }
          flushCurrent();
        }

        // 2. 新しい投稿にセクション丸ごと収まるか確認
        const freshPostNumber = posts.length + 1;
        const freshBudget = getBudget(freshPostNumber, totalEstimate);
        if (countXWeight(section) <= freshBudget) {
          current = section;
          continue;
        }

        // 3. セクション単体で上限を超えるため、改行・句点 → 文字単位で分割
        const pieces = splitSectionBySentenceAndLine(section);
        for (let pIdx = 0; pIdx < pieces.length; pIdx++) {
          let piece = pieces[pIdx];
          const curPostNum = posts.length + 1;
          let curBudget = getBudget(curPostNum, totalEstimate);

          if (!current) {
            piece = piece.replace(/^\n+/, '');
            if (!piece) continue;
          }

          const candidate = current + piece;
          if (countXWeight(candidate.replace(/\n+$/, '')) <= curBudget) {
            current = candidate;
            continue;
          }

          if (current) {
            const trimmedPiece = piece.replace(/^\n+/, '');
            const nextBudget = getBudget(posts.length + 2, totalEstimate);
            const isShortHeadingOnly = /^[^\n]+：\n$/.test(current);
            if (!isShortHeadingOnly || countXWeight(trimmedPiece.replace(/\n+$/, '')) <= nextBudget) {
              flushCurrent();
              piece = trimmedPiece;
              if (!piece) continue;
              curBudget = getBudget(posts.length + 1, totalEstimate);
              if (countXWeight(piece.replace(/\n+$/, '')) <= curBudget) {
                current = piece;
                continue;
              }
            } else {
              // 見出し直後の単一文が1投稿上限を超える場合、見出しだけ孤立しないよう結合して文字分割する
              piece = current + piece;
              current = '';
            }
          }

          // 単一断片が上限超過：文字単位で分割
          const subChunks = splitPieceByWeight(piece, curBudget);
          for (let cIdx = 0; cIdx < subChunks.length; cIdx++) {
            const sub = subChunks[cIdx];
            if (cIdx < subChunks.length - 1) {
              posts.push(sub.replace(/\n+$/, ''));
            } else {
              current = sub;
            }
          }
        }
      }

      if (current) {
        flushCurrent();
      }

      return posts;
    }

    let estimate = 1;
    let finalBodies = [];
    for (let iter = 0; iter < 8; iter++) {
      const bodies = packWithEstimate(estimate);
      const actualTotal = bodies.length;
      finalBodies = bodies;

      let allFit = actualTotal === estimate;
      if (allFit) {
        for (let i = 0; i < bodies.length; i++) {
          const text = bodies[i]
            ? `${bodies[i]}${getSuffix(i + 1, actualTotal)}`
            : getSuffix(i + 1, actualTotal).replace(/^\n/, '');
          if (countXWeight(text) > maxWeight) {
            allFit = false;
            break;
          }
        }
      }

      if (allFit) {
        break;
      }

      if (actualTotal > estimate) {
        estimate = actualTotal;
      } else {
        // 桁数振動を防ぐため1件余裕を持って収束させる
        estimate = Math.max(actualTotal, estimate + 1);
      }
    }

    const total = finalBodies.length;
    return finalBodies.map(function (body, idx) {
      const index = idx + 1;
      const suffix = getSuffix(index, total);
      const text = body
        ? `${body}${suffix}`
        : suffix.replace(/^\n/, '');
      const weight = countXWeight(text);
      return {
        index: index,
        total: total,
        text: text,
        weight: weight,
        maxWeight: maxWeight,
        isOver: weight > maxWeight,
      };
    });
  }

  AudioMemo.Formatter = {
    normalizeNewlines: normalizeNewlines,
    countXWeight: countXWeight,
    formatHashtags: formatHashtags,
    getSoundSignatureDisplay: getSoundSignatureDisplay,
    buildPlainSections: buildPlainSections,
    buildPlainText: buildPlainText,
    buildBlogMarkdown: buildBlogMarkdown,
    buildXShortFinalText: buildXShortFinalText,
    buildXIntentUrl: buildXIntentUrl,
    buildXThread: buildXThread,
  };
})(window);
