// Small, dependency-free content fingerprint (FNV-1a, 64-bit via BigInt) used
// to tie a verification record to the exact code and example it ran. Change
// either and the record no longer matches, so the snippet stops showing as
// verified until it is re-run.
export const fingerprint = (value) => {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  let h = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * prime) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
};

export const verificationKey = (snippet) =>
  fingerprint({ code: snippet.code, language: snippet.language, example: snippet.example || null });
