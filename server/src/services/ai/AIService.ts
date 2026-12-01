import { AIRouter, FeatureType } from './AIRouter.js';
import { AICompletionOptions, AICompletionResult } from './AIProvider.js';
import { PromptManager } from './PromptManager.js';
import { PromptRegistry } from './PromptRegistry.js';
import { AIResponseValidator } from './AIResponseValidator.js';

export class AIService {
  /**
   * Execute an AI completion with intelligent routing, automatic fallback and usage tracking
   */
  static async executeCompletion<T>(params: {
    prompt: string;
    systemPrompt: string;
    feature: FeatureType;
    userId?: string;
    options?: AICompletionOptions;
  }): Promise<AICompletionResult<T>> {
    return AIRouter.execute<T>(params.feature, params.prompt, params.systemPrompt, {
      ...params.options,
      userId: params.userId,
    });
  }

  // =========================================================================
  // HIGH-LEVEL FEATURE INTEGRATIONS
  // =========================================================================

  /**
   * Generate Skill Assessment Questions (Uses Groq ultra-low latency router)
   */
  static async generateAssessmentQuestions(params: {
    role: string;
    skill: string;
    difficulty: string;
    count: number;
    userId?: string;
  }): Promise<{ questions: any[]; provider: string; model: string }> {
    const systemPrompt = PromptRegistry.getSkillAssessmentSystemPrompt();
    const prompt = PromptManager.getAssessmentGenerationPrompt(params);

    const completion = await this.executeCompletion<{ questions: any[] }>({
      prompt,
      systemPrompt,
      feature: 'skill_assessment',
      userId: params.userId,
      options: { temperature: 0.2, maxTokens: 4000 },
    });

    const validation = AIResponseValidator.validateQuestions(completion.data);
    return {
      questions: validation.questions,
      provider: completion.provider,
      model: completion.model,
    };
  }

  /**
   * Evaluate a Subjective or Coding Answer
   */
  static async evaluateAnswer(params: {
    question: string;
    expectedConcepts?: string;
    studentAnswer: string;
    maxScore?: number;
    userId?: string;
  }): Promise<any> {
    const systemPrompt = PromptManager.getEvaluationSystemPrompt();
    const prompt = PromptManager.getAnswerEvaluationPrompt(params);

    const completion = await this.executeCompletion<any>({
      prompt,
      systemPrompt,
      feature: 'skill_assessment',
      userId: params.userId,
      options: { temperature: 0.1, maxTokens: 1500 },
    });

    return completion.data;
  }

  /**
   * Analyze Candidate Resume (Uses Claude deep-reasoning router)
   */
  static async analyzeResume(params: {
    resumeText: string;
    targetRole?: string;
    targetJobDescription?: string;
    userId?: string;
  }): Promise<any> {
    const systemPrompt = PromptRegistry.getResumeAnalysisSystemPrompt();
    const prompt = PromptManager.getResumeAnalysisPrompt(params);

    const completion = await this.executeCompletion<any>({
      prompt,
      systemPrompt,
      feature: 'resume_analysis',
      userId: params.userId,
      options: { temperature: 0.2, maxTokens: 4000 },
    });

    const validation = AIResponseValidator.validateResumeAnalysis(completion.data);
    return validation.analysis;
  }

  /**
   * Semantic Match against Job Description
   */
  static async matchJobDescription(params: {
    resumeText: string;
    jobDescription: string;
    userId?: string;
  }): Promise<any> {
    const systemPrompt = PromptManager.getResumeAnalysisSystemPrompt();
    const prompt = PromptManager.getJobMatchingPrompt(params);

    const completion = await this.executeCompletion<any>({
      prompt,
      systemPrompt,
      feature: 'resume_analysis',
      userId: params.userId,
      options: { temperature: 0.1, maxTokens: 2000 },
    });

    return completion.data;
  }

  /**
   * Generate Resume Section Improvements
   */
  static async improveResumeSections(params: {
    resumeText: string;
    targetRole?: string;
    targetJobDescription?: string;
    userId?: string;
  }): Promise<any> {
    const systemPrompt = PromptManager.getResumeAnalysisSystemPrompt();
    const prompt = PromptManager.getResumeImprovementPrompt(params);

    const completion = await this.executeCompletion<any>({
      prompt,
      systemPrompt,
      feature: 'resume_analysis',
      userId: params.userId,
      options: { temperature: 0.2, maxTokens: 3000 },
    });

    return completion.data;
  }

  /**
   * Job Shield Verification (Deterministic security checks + AI interpretation)
   */
  static async verifyJobPosting(params: {
    url?: string;
    companyName: string;
    recruiterEmail?: string;
    jobTitle: string;
    description: string;
    salaryText?: string;
    userId?: string;
  }): Promise<{
    verifiedStatus: 'VERIFIED' | 'SUSPICIOUS' | 'FRAUDULENT';
    authenticityScore: number;
    riskFactors: string[];
    evidenceSummary: string;
    safetyTips: string[];
  }> {
    const riskFactors: string[] = [];
    let deterministicDeductions = 0;

    const email = (params.recruiterEmail || '').toLowerCase();
    const freeProviders = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'mail.ru'];
    if (email && freeProviders.some((p) => email.endsWith(p))) {
      riskFactors.push(`Recruiter using public email provider (${email}) instead of company domain.`);
      deterministicDeductions += 25;
    }

    const descLower = (params.description || '').toLowerCase();
    const suspiciousKeywords = ['pay registration fee', 'wire transfer', 'telegram interview', 'deposit money', 'whatsapp only'];
    for (const kw of suspiciousKeywords) {
      if (descLower.includes(kw)) {
        riskFactors.push(`Detected scam indicator in job description: "${kw}"`);
        deterministicDeductions += 35;
      }
    }

    if (params.url && !params.url.startsWith('https://')) {
      riskFactors.push('Job link is not served over secure HTTPS.');
      deterministicDeductions += 20;
    }

    const systemPrompt = PromptRegistry.getJobVerificationSystemPrompt();
    const prompt = `Analyze this job posting for authenticity:
Company: ${params.companyName}
Title: ${params.jobTitle}
Recruiter Email: ${params.recruiterEmail || 'Not provided'}
Job Link: ${params.url || 'Not provided'}
Salary/Compensation: ${params.salaryText || 'Not specified'}
Job Description Snippet:
${params.description.substring(0, 1500)}

Detected Preliminary Flags:
${riskFactors.length > 0 ? riskFactors.join('\n') : 'None'}
`;

    try {
      const completion = await this.executeCompletion<any>({
        prompt,
        systemPrompt,
        feature: 'job_verification',
        userId: params.userId,
        options: { temperature: 0.1, maxTokens: 1500 },
      });

      const aiData = completion.data;
      const combinedRisk = Array.from(new Set([...riskFactors, ...(aiData.riskFactors || [])]));
      const finalScore = Math.max(0, Math.min(100, (aiData.authenticityScore || 85) - deterministicDeductions));

      let status: 'VERIFIED' | 'SUSPICIOUS' | 'FRAUDULENT' = 'VERIFIED';
      if (finalScore < 45 || deterministicDeductions >= 50) {
        status = 'FRAUDULENT';
      } else if (finalScore < 75) {
        status = 'SUSPICIOUS';
      }

      return {
        verifiedStatus: status,
        authenticityScore: finalScore,
        riskFactors: combinedRisk,
        evidenceSummary: aiData.evidenceSummary || 'Automated verification check completed.',
        safetyTips: aiData.safetyTips || [
          'Learnova verified employers will never ask for advance payments.',
          'Verify official company domain before sharing sensitive personal records.',
        ],
      };
    } catch {
      const finalScore = Math.max(10, 100 - deterministicDeductions);
      const status = finalScore < 50 ? 'FRAUDULENT' : finalScore < 75 ? 'SUSPICIOUS' : 'VERIFIED';
      return {
        verifiedStatus: status,
        authenticityScore: finalScore,
        riskFactors,
        evidenceSummary: 'Job posting evaluated using Learnova Deterministic Security Rules.',
        safetyTips: ['Never pay fees for recruitment or training kits.'],
      };
    }
  }

  /**
   * Calculate Job Suitability
   */
  static async calculateJobSuitability(params: {
    studentSkills: string[];
    degree?: string;
    jobTitle: string;
    jobRequirements: string;
    userId?: string;
  }): Promise<any> {
    const systemPrompt = PromptRegistry.getJobSuitabilitySystemPrompt();
    const prompt = `Candidate Skills: ${params.studentSkills.join(', ')}
Candidate Degree: ${params.degree || 'B.Tech Computer Science'}
Target Job: ${params.jobTitle}
Requirements:
${params.jobRequirements.substring(0, 1500)}`;

    try {
      const completion = await this.executeCompletion<any>({
        prompt,
        systemPrompt,
        feature: 'job_suitability',
        userId: params.userId,
        options: { temperature: 0.1, maxTokens: 1500 },
      });
      return completion.data;
    } catch {
      const reqLower = params.jobRequirements.toLowerCase();
      const matching = params.studentSkills.filter((s) => reqLower.includes(s.toLowerCase()));
      const matchPct = Math.min(100, Math.round((matching.length / Math.max(1, params.studentSkills.length)) * 100));
      return {
        matchPercentage: matchPct,
        mandatoryQualificationsMet: matchPct >= 50,
        matchingSkills: matching,
        missingMandatorySkills: [],
        recommendations: ['Upskill in highlighted stack requirements to raise match tier.'],
      };
    }
  }

  /**
   * Real-Time AI Mock Interview Dialogue & Turn Evaluation
   */
  static async conductMockInterviewTurn(params: {
    role: string;
    focusArea: string;
    history: Array<{ speaker: 'interviewer' | 'candidate'; message: string }>;
    latestAnswer: string;
    userId?: string;
  }): Promise<any> {
    const systemPrompt = PromptRegistry.getMockInterviewSystemPrompt(params.role, params.focusArea);
    const prompt = `Interview History:
${params.history.map((h) => `${h.speaker}: ${h.message}`).join('\n')}

Candidate's Latest Response:
"${params.latestAnswer}"

Evaluate candidate's answer and produce the next question.`;

    const completion = await this.executeCompletion<any>({
      prompt,
      systemPrompt,
      feature: 'mock_interview',
      userId: params.userId,
      options: { temperature: 0.2, maxTokens: 1500 },
    });

    return completion.data;
  }
}
