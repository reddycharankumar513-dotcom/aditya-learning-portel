const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_RESUME_EXTENSIONS = ['.pdf', '.docx', '.txt'];
const MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB

export const validateEmail = (email: string): boolean => {
  return EMAIL_PATTERN.test(email.trim());
};

export const validatePasswordStrength = (
  password: string
): { valid: boolean; reason?: string } => {
  if (!password || password.length < 6) {
    return { valid: false, reason: 'Password must be at least 6 characters long.' };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { valid: false, reason: 'Password should include both letters and numbers.' };
  }
  return { valid: true };
};

export const validateResumeFile = (file: {
  name: string;
  size: number;
}): { valid: boolean; reason?: string } => {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_RESUME_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedExt) {
    return { valid: false, reason: 'Only PDF, DOCX, and TXT files are supported.' };
  }
  if (file.size <= 0) {
    return { valid: false, reason: 'Selected file is empty.' };
  }
  if (file.size > MAX_RESUME_BYTES) {
    return { valid: false, reason: 'Resume size must not exceed 10 MB.' };
  }
  return { valid: true };
};

export const formatCurrencyINR = (amount: number): string => {
  if (!Number.isFinite(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
};
