import { MAX_NOTE_LENGTH, normalizePhMobile, validateTransactionAmount } from './format';

export interface KabanKoQrPayload {
  accountNumber: string;
  amount?: string;
  note?: string;
}

export interface BuildQrUrlOptions {
  accountNumber: string;
  amount?: string;
  note?: string;
  origin?: string;
}

const DEFAULT_ORIGIN = 'https://kabanko.vercel.app';

/**
 * Builds a KabanKo deep-link transfer URL for encoding inside a user's QR code.
 * Never includes credentials, tokens, balances, or trusted owner names.
 */
export function buildKabanKoQrUrl({
  accountNumber,
  amount,
  note,
  origin,
}: BuildQrUrlOptions): string {
  const mobile = normalizePhMobile(accountNumber);
  const safeAccount = mobile.valid && mobile.normalized ? mobile.normalized : accountNumber.trim();
  const baseOrigin =
    origin ?? (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : DEFAULT_ORIGIN);

  const url = new URL('/transfer', baseOrigin);
  url.searchParams.set('to', safeAccount);

  const trimmedAmount = amount?.trim();
  if (trimmedAmount) {
    const check = validateTransactionAmount(trimmedAmount);
    if (check.valid && check.normalizedAmount) {
      url.searchParams.set('amount', check.normalizedAmount);
    }
  }

  const trimmedNote = note?.trim();
  if (trimmedNote) {
    url.searchParams.set('note', trimmedNote.slice(0, MAX_NOTE_LENGTH));
  }

  return url.toString();
}

/**
 * Safely parses scanned QR text into a validated KabanKo transfer payload.
 * Accepts:
 *  - KabanKo deep-link URLs (`https://.../transfer?to=09XXXXXXXXX[&amount=...][&note=...]`)
 *  - `kabanko:09XXXXXXXXX` custom scheme
 *  - Plain valid Philippine mobile numbers (`09XXXXXXXXX` / `+639XXXXXXXXX`)
 * Returns null for any non-KabanKo or malformed payload.
 */
export function parseKabanKoQrPayload(rawText: string): KabanKoQrPayload | null {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return null;
  }

  // 1. Deep-link URL (absolute http/https or relative /transfer?to=...)
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/transfer?')) {
    let parsed: URL;
    try {
      parsed = trimmed.startsWith('/')
        ? new URL(trimmed, DEFAULT_ORIGIN)
        : new URL(trimmed);
    } catch {
      return null;
    }

    if (!parsed.pathname.replace(/\/+$/, '').endsWith('/transfer')) {
      return null;
    }

    const rawTo = parsed.searchParams.get('to');
    if (!rawTo) {
      return null;
    }

    const mobile = normalizePhMobile(rawTo);
    if (!mobile.valid || !mobile.normalized) {
      return null;
    }

    const result: KabanKoQrPayload = { accountNumber: mobile.normalized };

    const rawAmount = parsed.searchParams.get('amount')?.trim();
    if (rawAmount) {
      const check = validateTransactionAmount(rawAmount);
      if (check.valid && check.normalizedAmount) {
        result.amount = check.normalizedAmount;
      }
    }

    const rawNote = parsed.searchParams.get('note')?.trim();
    if (rawNote) {
      result.note = rawNote.slice(0, MAX_NOTE_LENGTH);
    }

    return result;
  }

  // 2. Simple custom scheme (`kabanko:09171001001`)
  if (/^kabanko:/i.test(trimmed)) {
    const rawAccount = trimmed.slice('kabanko:'.length).trim();
    const mobile = normalizePhMobile(rawAccount);
    if (!mobile.valid || !mobile.normalized) {
      return null;
    }
    return { accountNumber: mobile.normalized };
  }

  // 3. Bare valid PH mobile number
  const mobile = normalizePhMobile(trimmed);
  if (mobile.valid && mobile.normalized) {
    return { accountNumber: mobile.normalized };
  }

  return null;
}
