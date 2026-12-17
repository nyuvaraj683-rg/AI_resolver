// Input validation, sanitization, URL safety, and profile image compression utilities

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 256;
export const MAX_AVATAR_FILE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload limit
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function validateEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    return { valid: false, normalized, error: 'Email address is required.' };
  }
  if (normalized.length > 254) {
    return { valid: false, normalized, error: 'Email address is too long.' };
  }
  // Practical RFC-aligned format check without false verification claims
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(normalized)) {
    return { valid: false, normalized, error: 'Enter a valid email address (for example, name@example.com).' };
  }
  return { valid: true, normalized, error: '' };
}

export function validatePassword(password) {
  const value = typeof password === 'string' ? password : '';
  if (value.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`
    };
  }
  if (value.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.`
    };
  }
  return { valid: true, error: '' };
}

export function evaluatePasswordStrength(password) {
  const value = typeof password === 'string' ? password : '';
  if (!value) return { label: 'Empty', score: 0 };
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value) || /[^a-zA-Z0-9]/.test(value)) score += 1;
  if (value.length >= 16) score += 1;

  if (score <= 1) return { label: 'Too short', score: 1 };
  if (score === 2) return { label: 'Fair', score: 2 };
  if (score === 3) return { label: 'Good', score: 3 };
  return { label: 'Strong', score: 4 };
}

export function sanitizeText(value, maxLength = 500) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function validateDisplayName(name) {
  const cleaned = sanitizeText(name, 80);
  if (cleaned.length < 2) {
    return { valid: false, value: cleaned, error: 'Display name must be at least 2 characters.' };
  }
  return { valid: true, value: cleaned, error: '' };
}

export function validateUsername(username, fallbackName = '') {
  const raw = String(username ?? '').trim();
  const base = raw || String(fallbackName ?? '').trim().toLowerCase().replace(/[^a-z0-9_.-]+/g, '-').replace(/^-+|-+$/g, '');
  const cleaned = base.slice(0, 40);
  if (!cleaned) {
    return { valid: true, value: `student-${Math.floor(1000 + Math.random() * 9000)}`, error: '' };
  }
  if (cleaned.length < 3) {
    return { valid: false, value: cleaned, error: 'Username must be at least 3 characters.' };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(cleaned)) {
    return { valid: false, value: cleaned, error: 'Username can only use letters, numbers, dots, underscores, and hyphens.' };
  }
  return { valid: true, value: cleaned, error: '' };
}

export function validateSafeHttpUrl(url) {
  const raw = String(url ?? '').trim();
  if (!raw) return { valid: true, value: '', error: '' };
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, value: '', error: 'Website URL must start with http:// or https://.' };
    }
    return { valid: true, value: parsed.toString(), error: '' };
  } catch {
    return { valid: false, value: '', error: 'Enter a valid website URL (for example, https://example.com).' };
  }
}

export function isSafeHref(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function hasValidImageSignature(file) {
  if (typeof file.slice !== 'function' || typeof FileReader === 'undefined') return true;
  const buf = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (bytes.length < 4) return false;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isGif = bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38;
  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  return isPng || isJpeg || isGif || isWebp;
}

export function processProfileImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image file selected.'));
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      reject(new Error('Supported formats: PNG, JPEG, WebP, or GIF.'));
      return;
    }
    if (file.size > MAX_AVATAR_FILE_BYTES) {
      reject(new Error('Image must be 5 MB or smaller.'));
      return;
    }

    hasValidImageSignature(file)
      .then((validSig) => {
        if (!validSig) {
          reject(new Error('The file contents do not match a valid PNG, JPEG, WebP, or GIF image.'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read the selected image file.'));
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const img = new Image();
          img.onerror = () => reject(new Error('The selected file is not a valid image.'));
          img.onload = () => {
            try {
              const maxDim = 256;
              let { width, height } = img;
              if (width > maxDim || height > maxDim) {
                const ratio = Math.min(maxDim / width, maxDim / height);
                width = Math.max(1, Math.round(width * ratio));
                height = Math.max(1, Math.round(height * ratio));
              }
              const canvas = document.createElement('canvas');
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                resolve(dataUrl);
                return;
              }
              ctx.drawImage(img, 0, 0, width, height);
              const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
              const compressed = canvas.toDataURL(outMime, 0.85);
              resolve(compressed);
            } catch {
              reject(new Error('Could not process the selected image.'));
            }
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      })
      .catch(() => reject(new Error('Could not validate the selected image file.')));
  });
}
