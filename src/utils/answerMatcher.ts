import type { Language } from '../i18n/LanguageContext';

export function normalizeGuessText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\s\-_.,!?;:'"()（）【】「」『』、。，！？]/g, '');
}

export interface GuessEvaluation {
  isCorrect: boolean;
  feedback: string;
}

export function evaluateGuess(
  rawInput: string,
  primaryAnswer: string,
  aliases: string[],
  lang: Language = 'zh-TW'
): GuessEvaluation {
  const isEn = lang === 'en';
  const normalizedInput = normalizeGuessText(rawInput);
  if (!normalizedInput) {
    return {
      isCorrect: false,
      feedback: isEn ? 'Please enter your guess first.' : '請先輸入你的猜測答案。',
    };
  }

  const candidates = [primaryAnswer, ...aliases].map(normalizeGuessText).filter(Boolean);

  if (candidates.includes(normalizedInput)) {
    return {
      isCorrect: true,
      feedback: isEn ? 'Exact match! Target image identified.' : '完全正確！成功鎖定目標影像。',
    };
  }

  // Check partial / proximity match against primary answer & aliases
  const normPrimary = normalizeGuessText(primaryAnswer);
  const inputChars = Array.from(new Set(normalizedInput.split('')));
  const primaryChars = Array.from(new Set(normPrimary.split('')));
  const overlap = inputChars.filter((ch) => primaryChars.includes(ch));

  if (
    normPrimary.includes(normalizedInput) ||
    normalizedInput.includes(normPrimary) ||
    (overlap.length >= 1 && overlap.length / Math.max(1, primaryChars.length) >= 0.4)
  ) {
    return {
      isCorrect: false,
      feedback: isEn
        ? `Very close! The answer contains "${overlap[0] ?? ''}". Inspect a few more details.`
        : `很接近了！答案包含關鍵字「${overlap[0] ?? ''}」，再多觀察局部細節試試看。`,
    };
  }

  return {
    isCorrect: false,
    feedback: isEn
      ? 'Not a match yet. Try revealing another tile or zooming in closer.'
      : '尚未命中，試著點開更多格子或放大已開啟的局部來尋找線索。',
  };
}

export function buildPatternHint(answer: string, revealedIndices: number[]): string {
  const chars = Array.from(answer.trim());
  return chars
    .map((ch, idx) => {
      if (ch === ' ') return ' ';
      return revealedIndices.includes(idx) ? ch : '＿';
    })
    .join(' ');
}
