import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateEmail,
  validatePasswordStrength,
  validateResumeFile,
  formatCurrencyINR,
} from './validators.ts';

describe('client validators', () => {
  it('validates properly formatted email addresses', () => {
    assert.equal(validateEmail('student@learnova.in'), true);
    assert.equal(validateEmail('  admin@aditya-ed.org  '), true);
    assert.equal(validateEmail('invalid-email'), false);
    assert.equal(validateEmail('user@domain'), false);
  });

  it('enforces minimum password strength rules', () => {
    assert.equal(validatePasswordStrength('abc12').valid, false);
    assert.equal(validatePasswordStrength('onlyletters').valid, false);
    assert.equal(validatePasswordStrength('12345678').valid, false);
    assert.equal(validatePasswordStrength('Learnova2026').valid, true);
  });

  it('validates resume file extensions and 10MB size limits', () => {
    assert.equal(validateResumeFile({ name: 'resume.pdf', size: 102400 }).valid, true);
    assert.equal(validateResumeFile({ name: 'cv.DOCX', size: 50000 }).valid, true);
    assert.equal(validateResumeFile({ name: 'malware.exe', size: 1024 }).valid, false);
    assert.equal(validateResumeFile({ name: 'empty.pdf', size: 0 }).valid, false);
    assert.equal(validateResumeFile({ name: 'huge.pdf', size: 11 * 1024 * 1024 }).valid, false);
  });

  it('formats INR amounts with Indian grouping', () => {
    assert.equal(formatCurrencyINR(399), '₹399');
    assert.equal(formatCurrencyINR(120000), '₹1,20,000');
  });
});
