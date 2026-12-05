import { KycDocumentType } from '../types/trading';

export function deriveTraderId(uid: string | null | undefined): string {
  const clean = (uid ?? '').trim();
  if (!clean) return '140403526';
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  const num = 100000000 + (unsigned % 899999999);
  return String(num);
}

function isRepeatingOrSequential(digitsOrAlnum: string): boolean {
  const clean = digitsOrAlnum.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (clean.length < 4) return true;
  if (/^(.)\1+$/.test(clean)) return true;
  if ('01234567890123456789'.includes(clean)) return true;
  if ('98765432109876543210'.includes(clean)) return true;
  return false;
}

export function maskDocumentNumber(raw: string): string {
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.min(12, clean.length - 4))}${clean.slice(-4)}`;
}

export interface KycValidationResult {
  valid: boolean;
  error?: string;
  normalizedFullName?: string;
  normalizedCountry?: string;
  maskedDocNumber?: string;
}

export function validateKycSubmission(input: {
  fullName: string;
  dob: string;
  country: string;
  docType: KycDocumentType;
  docNumber: string;
  confirmed: boolean;
}): KycValidationResult {
  const fullName = input.fullName.trim().replace(/\s+/g, ' ');
  if (fullName.length < 4 || fullName.length > 80) {
    return { valid: false, error: 'Enter your full legal name (at least 4 characters).' };
  }
  if (!/^[\p{L}\s.'-]+$/u.test(fullName)) {
    return { valid: false, error: 'Full legal name must only contain letters and valid name characters.' };
  }
  const nameWords = fullName.split(' ').filter((w) => w.length >= 2);
  if (nameWords.length < 2) {
    return { valid: false, error: 'Enter both your first and last legal name as printed on your ID.' };
  }

  const dob = input.dob.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    return { valid: false, error: 'Select a valid Date of Birth.' };
  }
  const birthDate = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(birthDate.getTime())) {
    return { valid: false, error: 'Date of Birth is invalid.' };
  }
  const now = new Date();
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - birthDate.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < birthDate.getUTCDate())) {
    age--;
  }
  if (age < 18) {
    return { valid: false, error: 'You must be at least 18 years old to verify your account.' };
  }
  if (age > 110) {
    return { valid: false, error: 'Please enter a valid Date of Birth.' };
  }

  const country = input.country.trim();
  if (country.length < 2 || country.length > 60 || /^\d+$/.test(country)) {
    return { valid: false, error: 'Enter your valid country of citizenship.' };
  }

  const rawDoc = input.docNumber.trim().replace(/[\s-]+/g, '').toUpperCase();
  if (isRepeatingOrSequential(rawDoc)) {
    return {
      valid: false,
      error: 'Please enter a genuine government document number (test/sequential patterns are rejected).',
    };
  }

  if (input.docType === 'nid') {
    if (!/^\d{10}$|^\d{13}$|^\d{17}$|^[A-Z0-9]{8,17}$/.test(rawDoc) || !/\d{6,}/.test(rawDoc)) {
      return {
        valid: false,
        error: 'National ID (NID) must be a valid 10, 13, or 17-digit NID or official 8–17 character ID number.',
      };
    }
  } else if (input.docType === 'passport') {
    if (!/^[A-Z0-9]{6,12}$/.test(rawDoc) || !/[A-Z]/.test(rawDoc) || !/\d{4,}/.test(rawDoc)) {
      return {
        valid: false,
        error: 'Passport number must be 6–12 alphanumeric characters including letter prefix and digits.',
      };
    }
  } else if (input.docType === 'driving_license') {
    if (!/^[A-Z0-9]{8,20}$/.test(rawDoc) || !/\d{4,}/.test(rawDoc)) {
      return {
        valid: false,
        error: 'Driving License number must be 8–20 alphanumeric characters.',
      };
    }
  }

  if (!input.confirmed) {
    return {
      valid: false,
      error: 'Please confirm that all submitted identity details match your official document.',
    };
  }

  return {
    valid: true,
    normalizedFullName: fullName,
    normalizedCountry: country,
    maskedDocNumber: maskDocumentNumber(rawDoc),
  };
}

export function validateContactInputs(
  emailRaw: string,
  phoneRaw: string
): { valid: boolean; error?: string; normalizedEmail?: string; normalizedPhone?: string } {
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) {
    return { valid: false, error: 'Enter a valid email address (e.g. name@domain.com).' };
  }

  const phone = phoneRaw.trim().replace(/\s+/g, ' ');
  const digitsOnly = phone.replace(/\D/g, '');
  if (digitsOnly.length < 10 || digitsOnly.length > 15) {
    return {
      valid: false,
      error: 'Enter a valid mobile number with country code or 10–15 digits.',
    };
  }
  if (isRepeatingOrSequential(digitsOnly)) {
    return { valid: false, error: 'Please enter a valid active phone number.' };
  }
  if (digitsOnly.startsWith('880') && !/^8801[3-9]\d{8}$/.test(digitsOnly)) {
    return {
      valid: false,
      error: 'Enter a valid Bangladesh mobile number (+880 13–19XXXXXXXX).',
    };
  }
  if (digitsOnly.startsWith('01') && digitsOnly.length === 11 && !/^01[3-9]\d{8}$/.test(digitsOnly)) {
    return {
      valid: false,
      error: 'Enter a valid 11-digit mobile number starting with 013–019.',
    };
  }

  return { valid: true, normalizedEmail: email, normalizedPhone: phone.slice(0, 32) };
}

/* ---------------- Standard RFC 6238 TOTP (HMAC-SHA1) ---------------- */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(length = 20): string {
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += BASE32_ALPHABET[bytes[i] % 32];
  }
  return out;
}

function decodeBase32(base32: string): Uint8Array {
  const cleaned = base32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(output);
}

export function buildOtpAuthUri(secret: string, accountLabel: string, issuer = 'Quttex'): string {
  const label = encodeURIComponent(`${issuer}:${accountLabel}`);
  const iss = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${iss}&algorithm=SHA1&digits=6&period=30`;
}

export async function computeTotpCode(secret: string, counterStep: number): Promise<string> {
  const keyBytes = decodeBase32(secret);
  const keyBuf = keyBytes.buffer.slice(
    keyBytes.byteOffset,
    keyBytes.byteOffset + keyBytes.byteLength
  ) as ArrayBuffer;

  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  const high = Math.floor(counterStep / 0x100000000);
  const low = counterStep >>> 0;
  view.setUint32(0, high, false);
  view.setUint32(4, low, false);

  const cryptoKey = await window.crypto.subtle.importKey(
    'raw',
    keyBuf,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await window.crypto.subtle.sign('HMAC', cryptoKey, counterBuf));
  const offset = sig[sig.length - 1] & 0x0f;
  const binCode =
    ((sig[offset] & 0x7f) << 24) |
    ((sig[offset + 1] & 0xff) << 16) |
    ((sig[offset + 2] & 0xff) << 8) |
    (sig[offset + 3] & 0xff);
  return String(binCode % 1000000).padStart(6, '0');
}

export async function verifyTotpCode(
  secret: string,
  codeRaw: string,
  windowSteps = 1
): Promise<boolean> {
  const cleanCode = codeRaw.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode) || !secret || secret.length < 16) {
    return false;
  }
  const currentStep = Math.floor(Date.now() / 1000 / 30);
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const expected = await computeTotpCode(secret, currentStep + delta);
    if (expected === cleanCode) return true;
  }
  return false;
}
