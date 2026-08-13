const RTL_CHARACTER = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g;
const LETTER_CHARACTER = /[A-Za-z\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g;

export function isRtlText(text: string): boolean {
  const rtlCount = text.match(RTL_CHARACTER)?.length ?? 0;
  const letterCount = text.match(LETTER_CHARACTER)?.length ?? 0;
  return rtlCount > 0 && rtlCount / Math.max(letterCount, 1) >= 0.3;
}
