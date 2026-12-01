import assert from 'assert';
import jwt from 'jsonwebtoken';
import {
  getAuthUserId,
  signUserToken,
  escapeRegex,
  parsePagination,
  sanitizeUser,
} from '../utils/requestHelpers.js';
import { requireRole, requireAdmin } from '../middleware/roleMiddleware.js';
import { uploadController } from '../controllers/uploadController.js';
import { updateApplicationStage } from '../controllers/careerHubController.js';
import { ENV } from '../config/env.js';

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

async function runSecurityAndHelperTests() {
  console.log('\n=== RUNNING SECURITY, RBAC & REQUEST HELPER TEST SUITE ===\n');

  // TEST 1: Canonical getAuthUserId resolution
  console.log('[TEST 1] Verifying getAuthUserId resolution across Mongoose, Firestore & legacy formats...');
  assert.strictEqual(getAuthUserId({ user: { _id: 'mongo_123' } } as any), 'mongo_123');
  assert.strictEqual(getAuthUserId({ user: { id: 'firestore_456' } } as any), 'firestore_456');
  assert.strictEqual(getAuthUserId({ user: { userId: 'legacy_789' } } as any), 'legacy_789');
  assert.strictEqual(getAuthUserId({} as any), undefined);
  console.log('  ✓ getAuthUserId handles _id, id, userId, and unauthenticated requests cleanly');

  // TEST 2: JWT signing & User sanitization
  console.log('\n[TEST 2] Verifying signUserToken and sanitizeUser credential stripping...');
  const token = signUserToken({ _id: 'user_abc', role: 'employer', email: 'hr@corp.io' });
  const decoded: any = jwt.verify(token, ENV.JWT_SECRET);
  assert.strictEqual(decoded.id, 'user_abc');
  assert.strictEqual(decoded.role, 'employer');

  const sanitized = sanitizeUser({
    _id: 'user_abc',
    name: 'Test User',
    password: '$2a$10$hashedpassword',
    resetPasswordToken: 'secret_reset',
    resetPasswordExpire: new Date(),
  });
  assert.strictEqual('password' in sanitized, false, 'Password must be stripped');
  assert.strictEqual('resetPasswordToken' in sanitized, false, 'Reset token must be stripped');
  assert.strictEqual('resetPasswordExpire' in sanitized, false, 'Reset expiry must be stripped');
  assert.strictEqual(sanitized.name, 'Test User');
  console.log('  ✓ Token claims and user credential redaction verified');

  // TEST 3: ReDoS Regex Escaping & Pagination Clamping
  console.log('\n[TEST 3] Verifying ReDoS regex escaping and pagination bounds...');
  const maliciousInput = 'react.*(a+)+$^[0-9]?';
  const escaped = escapeRegex(maliciousInput);
  const compiled = new RegExp(escaped, 'i');
  assert.strictEqual(compiled.test(maliciousInput), true, 'Escaped regex must match literal string safely');
  assert.strictEqual(compiled.test('reactxxxx'), false, 'Escaped metacharacters must not act as wildcards');

  const clampedMax = parsePagination({ page: '-5', limit: '9999' }, { limit: 20, maxLimit: 50 });
  assert.strictEqual(clampedMax.page, 1, 'Negative page should clamp to 1');
  assert.strictEqual(clampedMax.limit, 50, 'Limit should clamp to maxLimit');
  assert.strictEqual(clampedMax.skip, 0);

  const pageThree = parsePagination({ page: '3', limit: '15' });
  assert.strictEqual(pageThree.skip, 30);
  console.log('  ✓ Regex escaping and pagination bounds verified');

  // TEST 4: Role Middleware Enforcement
  console.log('\n[TEST 4] Verifying RBAC requireRole and requireAdmin guards...');
  let nextCalled = false;
  const studentRes = createMockRes();
  requireRole('employer', 'admin')(
    { user: { _id: 's1', role: 'student' } } as any,
    studentRes,
    () => { nextCalled = true; }
  );
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(studentRes.statusCode, 403, 'Student must be blocked from employer routes');

  let employerPassed = false;
  const employerRes = createMockRes();
  requireRole('employer', 'admin')(
    { user: { _id: 'e1', role: 'employer' } } as any,
    employerRes,
    () => { employerPassed = true; }
  );
  assert.strictEqual(employerPassed, true);

  let staffDenied = false;
  const adminRes = createMockRes();
  requireAdmin(
    { user: { _id: 'st1', role: 'staff' } } as any,
    adminRes,
    () => { staffDenied = true; }
  );
  assert.strictEqual(staffDenied, false);
  assert.strictEqual(adminRes.statusCode, 403, 'Staff user cannot access admin-only routes');
  console.log('  ✓ RBAC role middleware enforcement verified');

  // TEST 5: Upload Key Traversal & Cross-User Access Protection
  console.log('\n[TEST 5] Verifying S3 Download URL traversal and ownership guards...');
  const traversalRes = createMockRes();
  await uploadController.getPresignedDownloadUrl(
    { user: { _id: 'u1', role: 'student' }, query: { key: 'uploads/resume/../u2/secret.pdf' } } as any,
    traversalRes
  );
  assert.strictEqual(traversalRes.statusCode, 400, 'Path traversal key must be rejected');

  const crossStudentRes = createMockRes();
  await uploadController.getPresignedDownloadUrl(
    { user: { _id: 'u1', role: 'student' }, query: { key: 'uploads/resume/u2/123_cv.pdf' } } as any,
    crossStudentRes
  );
  assert.strictEqual(crossStudentRes.statusCode, 403, 'Student cannot download another student file');

  const employerPrivateRes = createMockRes();
  await uploadController.getPresignedDownloadUrl(
    { user: { _id: 'emp1', role: 'employer' }, query: { key: 'uploads/certificate/u2/123_cert.pdf' } } as any,
    employerPrivateRes
  );
  assert.strictEqual(employerPrivateRes.statusCode, 403, 'Employer cannot download non-resume student documents');
  console.log('  ✓ S3 path traversal and category/ownership protections verified');

  // TEST 6: Student Pipeline Self-Approval Prevention
  console.log('\n[TEST 6] Verifying student application stage transition protection...');
  const selfOfferRes = createMockRes();
  await updateApplicationStage(
    {
      user: { _id: 'student_1', role: 'student' },
      body: { applicationId: 'app_1', status: 'offered' },
    } as any,
    selfOfferRes
  );
  assert.strictEqual(selfOfferRes.statusCode, 403, 'Students must not self-assign offered/shortlisted stages');
  console.log('  ✓ Student pipeline self-elevation blocked cleanly');

  console.log('\n==============================================================');
  console.log(' ALL 6 SECURITY, RBAC & REQUEST HELPER TESTS PASSED CLEANLY! ');
  console.log('==============================================================\n');
}

runSecurityAndHelperTests().catch((err) => {
  console.error('Security test failure:', err);
  process.exit(1);
});
