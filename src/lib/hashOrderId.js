// ─── Order ID Hash Utility ────────────────────────────────────────────────────
// Converts numeric order IDs to/from PBS-XXXX-XXXX format
// Uses Base32-like encoding with a salt to obscure sequential IDs
// Alphabet excludes confusing chars: 0, O, 1, I

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 chars
const BASE = ALPHABET.length;
// XOR salt to obscure sequential pattern
const SALT_VALUE = 0x4B2A; // 19242 decimal

/**
 * Encodes a numeric order ID into PBS-XXXX-XXXX format
 * @param {number} orderId
 * @returns {string} e.g. "PBS-A3F2-K9P1"
 */
export function encodeOrderId(orderId) {
  // XOR with salt to obscure sequential IDs
  let n = (orderId ^ SALT_VALUE) >>> 0;

  // Encode to base32 string, padded to 8 chars
  let encoded = "";
  for (let i = 0; i < 8; i++) {
    encoded = ALPHABET[n % BASE] + encoded;
    n = Math.floor(n / BASE);
  }

  return `PBS-${encoded.slice(0, 4)}-${encoded.slice(4, 8)}`;
}

/**
 * Decodes a PBS-XXXX-XXXX hash back to numeric order ID
 * @param {string} hash e.g. "PBS-A3F2-K9P1" or "A3F2-K9P1" or "A3F2K9P1"
 * @returns {number|null} original order ID, or null if invalid
 */
export function decodeOrderId(hash) {
  try {
    // Strip prefix and dashes
    const clean = hash
      .replace(/^PBS-/i, "")
      .replace(/-/g, "")
      .toUpperCase();

    if (clean.length !== 8) return null;

    // Decode from base32
    let n = 0;
    for (const char of clean) {
      const idx = ALPHABET.indexOf(char);
      if (idx === -1) return null;
      n = n * BASE + idx;
    }

    // Reverse XOR
    return (n ^ SALT_VALUE) >>> 0;
  } catch {
    return null;
  }
}

/**
 * Formats a raw hash input for display (normalizes to PBS-XXXX-XXXX)
 * Accepts: "28", "ORD-28", "PBS-A3F2-K9P1", "A3F2K9P1"
 * @param {string} input
 * @returns {string} display hash or original if already numeric
 */
export function formatOrderDisplay(input) {
  const trimmed = input.trim();

  // If it's already a PBS hash
  if (/^PBS-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  // If numeric or ORD- prefix → encode it
  const raw = trimmed.replace(/^ORD-/i, "");
  const num = parseInt(raw, 10);
  if (!isNaN(num)) return encodeOrderId(num);

  return trimmed;
}