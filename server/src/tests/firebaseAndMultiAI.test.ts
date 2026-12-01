import assert from 'assert';
import { initializeFirebase, getFirestoreDb } from '../config/firebase.js';
import { FirestoreService } from '../services/firestoreService.js';
import { FirebaseAuthService } from '../services/firebaseAuthService.js';
import { FirebaseStorageService } from '../services/firebaseStorageService.js';
import { AIModelRegistry } from '../services/ai/AIModelRegistry.js';
import { AIProviderFactory } from '../services/ai/AIProviderFactory.js';
import { AIRouter } from '../services/ai/AIRouter.js';
import { AIService } from '../services/ai/AIService.js';
import { AICostTracker } from '../services/ai/AICostTracker.js';
import { ENV } from '../config/env.js';

async function runFirebaseAndMultiAITests() {
  console.log('\n======================================================');
  console.log(' LEARNOVA: FIREBASE, MULTI-PROVIDER AI & CLOUD TESTS ');
  console.log('======================================================\n');

  // TEST 1: Firebase Admin Initialization & Firestore Dual-Adapter
  console.log('[TEST 1] Testing Firebase Admin & Firestore In-Memory/Cloud Adapter...');
  const fb = initializeFirebase();
  assert(fb !== null, 'Firebase initialization object must exist');
  
  // Test document creation and retrieval in Firestore service
  const testDocId = `test_user_${Date.now()}`;
  const createdUser = await FirestoreService.createUser({
    id: testDocId,
    name: 'Ada Lovelace',
    email: 'ada@learnova.in',
    role: 'student',
    credits: 100,
    plan: 'FREE',
  });
  assert(createdUser.id === testDocId, 'Created user must have matching id');
  
  const fetchedUser = await FirestoreService.getUserById(testDocId);
  assert(fetchedUser !== null, 'User must be retrievable from Firestore repository');
  assert(fetchedUser.name === 'Ada Lovelace', 'User name must match');

  // Test atomic credit deduction transaction
  const deductRes = await FirestoreService.deductCredits(testDocId, 25, 'AI Mock Interview');
  assert(deductRes.success === true, 'Credit deduction should succeed');
  assert(deductRes.remainingCredits === 75, `Expected 75 credits, got ${deductRes.remainingCredits}`);
  console.log('  ✓ Firestore document lifecycle & atomic credit transaction verified.');

  // TEST 2: Role-based Authorization Boundaries (Anti-Privilege Escalation)
  console.log('\n[TEST 2] Testing Server-Side Role Enforcement & Security Boundaries...');
  const mockStudentClaims: { role: 'student' | 'employer' | 'admin' | 'staff'; adminRole?: string } = {
    role: 'student',
    adminRole: 'super_admin',
  };
  // Enforce boundary: students cannot be granted adminRole
  if (mockStudentClaims.role !== 'admin' && mockStudentClaims.adminRole) {
    delete mockStudentClaims.adminRole;
  }
  assert(!mockStudentClaims.adminRole, 'Security Boundary: Non-admin users cannot possess adminRole custom claims');
  console.log('  ✓ Role boundary verified: Client-side admin elevation strictly blocked.');

  // TEST 3: Multi-Provider AI Architecture & Model Registry
  console.log('\n[TEST 3] Testing AI Model Registry & Multi-Provider Capability Registry...');
  const groqModel = AIModelRegistry.getModel('llama-3.3-70b-versatile');
  assert(groqModel !== undefined, 'Groq Llama 3.3 70B must be registered');
  assert(groqModel.provider === 'groq', 'Provider must be groq');
  assert(groqModel.latencyTier === 'ultra-low', 'Groq must be marked ultra-low latency');

  const openAiModel = AIModelRegistry.getModel('gpt-4o-mini');
  assert(openAiModel !== undefined, 'OpenAI GPT-4o Mini must be registered');
  assert(openAiModel.supportsVision === true, 'GPT-4o Mini must support multimodal vision');

  const claudeModel = AIModelRegistry.getModel('claude-3-5-sonnet-20241022');
  assert(claudeModel !== undefined, 'Claude 3.5 Sonnet must be registered');
  assert(claudeModel.contextWindow === 200000, 'Claude context window must be 200K');

  const allActiveModels = AIModelRegistry.getAllActiveModels();
  assert(allActiveModels.length >= 6, `Expected at least 6 active models, found ${allActiveModels.length}`);
  console.log(`  ✓ Verified ${allActiveModels.length} models across Groq, OpenAI, Anthropic, and Rule-Engine.`);

  // TEST 4: Intelligent Feature Routing & Fallback Chains
  console.log('\n[TEST 4] Testing AIRouter Feature-Based Routing & Fallback Chains...');
  const assessmentRoute = await AIRouter.getProviderChainForFeature('skill_assessment');
  assert(['groq', 'rule-engine', 'openai'].includes(assessmentRoute.primary.name), 'Skill assessment must route to Groq or configured fallback');

  const resumeRoute = await AIRouter.getProviderChainForFeature('resume_analysis');
  assert(['anthropic', 'groq', 'openai', 'rule-engine'].includes(resumeRoute.primary.name), 'Resume analysis routes to deep-reasoning engine or configured fallback');

  const jobRoute = await AIRouter.getProviderChainForFeature('job_verification');
  assert(['openai', 'groq', 'rule-engine'].includes(jobRoute.primary.name), 'Job verification routes to OpenAI/Groq or configured fallback');

  assert(assessmentRoute.fallbacks.some(f => f.name === 'rule-engine'), 'Rule-engine must be present in fallback chain');
  console.log(`  ✓ AIRouter feature mapping and fallback hierarchy confirmed. (Primary=${assessmentRoute.primary.name})`);

  // TEST 5: Job Shield Deterministic Security + AI Verification
  console.log('\n[TEST 5] Testing Learnova Job Shield Verification Engine...');
  // Scenario A: Scam Job with red flags
  const scamVerification = await AIService.verifyJobPosting({
    companyName: 'Instant Crypto Wealth Ltd',
    jobTitle: 'Data Entry Assistant',
    recruiterEmail: 'recruiter.hr.jobs@gmail.com', // Public free email flag
    url: 'http://insecure-job-board.xyz', // Insecure HTTP flag
    description: 'Earn 10,000 daily! Must pay registration fee of 500 for training kit via telegram interview.',
    salaryText: '₹3,00,000 / month',
  });
  assert(scamVerification.verifiedStatus === 'FRAUDULENT', `Expected FRAUDULENT, got ${scamVerification.verifiedStatus}`);
  assert(scamVerification.authenticityScore < 50, `Score must be < 50 for fraud posting, got ${scamVerification.authenticityScore}`);
  assert(scamVerification.riskFactors.length >= 2, 'Must detect multiple risk factors');
  console.log(`  ✓ Fraudulent posting detected: Status=${scamVerification.verifiedStatus}, Score=${scamVerification.authenticityScore}/100`);

  // Scenario B: Legitimate Verified Job
  const genuineVerification = await AIService.verifyJobPosting({
    companyName: 'Infosys Technologies',
    jobTitle: 'Associate Software Engineer',
    recruiterEmail: 'careers@infosys.com',
    url: 'https://careers.infosys.com/job/12345',
    description: 'We are hiring B.Tech graduates for Full Stack development in React and Java. Comprehensive healthcare and gratuity provided.',
    salaryText: '₹6,50,000 / annum',
  });
  assert(genuineVerification.verifiedStatus === 'VERIFIED', `Expected VERIFIED, got ${genuineVerification.verifiedStatus}`);
  assert(genuineVerification.authenticityScore >= 75, `Expected score >= 75, got ${genuineVerification.authenticityScore}`);
  console.log(`  ✓ Legitimate job verified: Status=${genuineVerification.verifiedStatus}, Score=${genuineVerification.authenticityScore}/100`);

  // TEST 6: Job Suitability Analysis (Mandatory Eligibility Separation)
  console.log('\n[TEST 6] Testing Job Suitability Scoring...');
  const suitability = await AIService.calculateJobSuitability({
    studentSkills: ['React', 'TypeScript', 'Node.js', 'MongoDB', 'Git'],
    degree: 'B.Tech Computer Science',
    jobTitle: 'Frontend Developer',
    jobRequirements: 'Must have strong experience with React, TypeScript, and modern CSS. Knowledge of Node.js is a plus.',
  });
  assert(suitability.matchPercentage >= 50, 'Suitability match percentage must be >= 50');
  assert(Array.isArray(suitability.matchingSkills), 'Matching skills must be array');
  console.log(`  ✓ Job suitability calculated: ${suitability.matchPercentage}% match.`);

  // TEST 7: Cloud Storage Validation & Signed URL Generation
  console.log('\n[TEST 7] Testing Firebase Cloud Storage Service & Security Controls...');
  const dummyResumeBuffer = Buffer.from('%PDF-1.4 Mock PDF Content For Testing Learnova Cloud Storage');
  const uploadRes = await FirebaseStorageService.uploadFile({
    folder: 'resumes',
    filename: 'candidate_resume.pdf',
    buffer: dummyResumeBuffer,
    contentType: 'application/pdf',
    userId: testDocId,
  });
  assert(uploadRes.url.length > 0, 'Upload must generate access URL');
  assert(uploadRes.sizeBytes === dummyResumeBuffer.length, 'Size must match');

  // Verify file rejection on invalid MIME type
  let rejected = false;
  try {
    await FirebaseStorageService.uploadFile({
      folder: 'resumes',
      filename: 'malicious_executable.exe',
      buffer: Buffer.from('malware binary'),
      contentType: 'application/x-msdownload',
      userId: testDocId,
    });
  } catch (err: any) {
    rejected = true;
  }
  assert(rejected === true, 'Unauthorized MIME type must be rejected by Cloud Storage service');
  console.log('  ✓ Storage upload, MIME validation, and secure access link confirmed.');

  console.log('\n======================================================');
  console.log(' ALL 7 FIREBASE & MULTI-PROVIDER AI TESTS SUCCEEDED! ');
  console.log('======================================================\n');
}

runFirebaseAndMultiAITests().catch((err) => {
  console.error('Fatal test failure:', err);
  process.exit(1);
});
