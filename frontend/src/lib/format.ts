const phpFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const manilaDateTimeFormatter = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const manilaDateFormatter = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

export function formatPhp(amount: number | string): string {
  const numeric = typeof amount === 'number' ? amount : Number(String(amount).trim());
  if (!Number.isFinite(numeric)) {
    return phpFormatter.format(0);
  }
  return phpFormatter.format(numeric);
}

export function formatManilaDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return manilaDateTimeFormatter.format(date);
}

export function formatManilaDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return manilaDateFormatter.format(date);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);

  try {
    textarea.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export const MIN_TRANSACTION_CENTS = 100n;
export const MAX_TRANSACTION_CENTS = 100_000_000n;
export const MAX_NOTE_LENGTH = 200;

export interface AmountValidationResult {
  valid: boolean;
  cents?: bigint;
  normalizedAmount?: string;
  error?: string;
}

function normalizeGroupedNumber(raw: string, allowNegative: boolean): string | null {
  if (!raw.includes(',')) {
    return raw;
  }
  const pattern = allowNegative
    ? /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/
    : /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/;
  return pattern.test(raw) ? raw.replace(/,/g, '') : null;
}

export function parseMoneyToCents(raw: number | string | null | undefined): bigint | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const trimmed = String(raw).trim();
  if (!trimmed) {
    return null;
  }
  const cleaned = normalizeGroupedNumber(trimmed, true);
  if (!cleaned) {
    return null;
  }
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) {
    return null;
  }
  const sign = match[1] ? -1n : 1n;
  const whole = BigInt(match[2]);
  const fractionRaw = match[3] ?? '';
  if (fractionRaw.length > 2) {
    return null;
  }
  const fraction = BigInt(fractionRaw.padEnd(2, '0'));
  return sign * (whole * 100n + fraction);
}

export function centsToDecimalString(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const fraction = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function formatCentsAsPhp(cents: bigint): string {
  return formatPhp(centsToDecimalString(cents));
}

export function validateTransactionAmount(raw: string): AmountValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Amount is required.' };
  }

  if (trimmed.startsWith('-')) {
    if (trimmed.includes(',') && !normalizeGroupedNumber(trimmed, true)) {
      return { valid: false, error: 'Enter a valid amount in PHP (e.g. 500 or 1,000.50).' };
    }
    return { valid: false, error: 'Amount must be at least ₱1.00.' };
  }

  const normalizedInput = normalizeGroupedNumber(trimmed, false);
  if (!normalizedInput) {
    return { valid: false, error: 'Enter a valid amount in PHP (e.g. 500 or 1,000.50).' };
  }

  if (/^\d+\.\d{3,}$/.test(normalizedInput)) {
    return { valid: false, error: 'Amount must have at most 2 decimal places.' };
  }

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(normalizedInput);
  if (!match) {
    return { valid: false, error: 'Enter a valid amount in PHP (e.g. 500 or 1,000.50).' };
  }

  const wholeRaw = match[1].replace(/^0+(?=\d)/, '');
  const fractionRaw = match[2] ?? '';
  const cents = BigInt(wholeRaw) * 100n + BigInt(fractionRaw.padEnd(2, '0'));

  if (cents < MIN_TRANSACTION_CENTS) {
    return { valid: false, error: 'Amount must be at least ₱1.00.' };
  }

  if (wholeRaw.length > 7 || cents > MAX_TRANSACTION_CENTS) {
    return { valid: false, error: 'Amount must not exceed ₱1,000,000.00.' };
  }

  return {
    valid: true,
    cents,
    normalizedAmount: centsToDecimalString(cents),
  };
}

export interface PhMobileValidationResult {
  valid: boolean;
  normalized?: string;
  error?: string;
}

/**
 * Validates and normalizes Philippine mobile numbers into canonical 11-digit `09XXXXXXXXX`.
 * Accepts `09171234567`, `+639171234567`, `639171234567`, `9171234567`, and formatted spaces/hyphens.
 */
export function normalizePhMobile(raw: string): PhMobileValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Mobile number is required.' };
  }

  const compact = trimmed.replace(/[\s\-().]+/g, '');
  let candidate = compact;
  if (compact.startsWith('+63')) {
    candidate = `0${compact.slice(3)}`;
  } else if (compact.startsWith('63') && compact.length === 12) {
    candidate = `0${compact.slice(2)}`;
  } else if (compact.startsWith('9') && compact.length === 10) {
    candidate = `0${compact}`;
  }

  if (!/^09\d{9}$/.test(candidate)) {
    return {
      valid: false,
      error: 'Enter a valid Philippine mobile number (e.g. 09171234567 or +639171234567).',
    };
  }

  return { valid: true, normalized: candidate };
}
