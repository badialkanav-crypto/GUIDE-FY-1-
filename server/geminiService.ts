import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'crypto';
import type {
  CareerGuidanceResult,
  CareerProfileInput,
  ResumeAnalysisResult,
  VerifiedVideoResource,
  VerifiedWebResource,
} from '../src/types/guidefy.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function extractJsonObject(raw: string): Record<string, any> {
  const trimmed = raw.trim();
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(withoutFences);
  } catch {
    const start = withoutFences.indexOf('{');
    const end = withoutFences.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(withoutFences.slice(start, end + 1));
    }
    throw new Error('The AI returned an unexpected response format. Please try again.');
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxRetries) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function isQuotaExhaustedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.includes('RESOURCE_EXHAUSTED') || msg.includes('"code":429') || msg.includes('429');
}

async function generateWithQuotaFallback(
  ai: GoogleGenAI,
  params: {
    contents: any;
    systemInstruction: string;
    responseMimeType?: string;
    responseSchema?: any;
  }
) {
  const baseConfig: Record<string, any> = {
    systemInstruction: params.systemInstruction,
  };
  if (params.responseMimeType) baseConfig.responseMimeType = params.responseMimeType;
  if (params.responseSchema) baseConfig.responseSchema = params.responseSchema;

  try {
    return await withRetry(() =>
      ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: params.contents,
        config: {
          ...baseConfig,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );
  } catch (primaryErr) {
    if (!isQuotaExhaustedError(primaryErr)) {
      throw primaryErr;
    }
    console.warn(
      `${PRIMARY_MODEL} quota exhausted (429); falling back to ${FALLBACK_MODEL}.`
    );
    return await withRetry(() =>
      ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: params.contents,
        config: baseConfig,
      })
    );
  }
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API access was denied. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Your Free Tier daily Gemini API quota has been reached. Upgrading to a billing-enabled API key in Settings > Secrets increases your quota immediately.',
    };
  }
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  return {
    status: 500,
    message: raw || 'An unexpected error occurred while communicating with the AI service.',
  };
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
}

function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.min(max, Math.max(min, val));
}

const resumeResponseSchema = {
  type: Type.OBJECT,
  properties: {
    candidateName: { type: Type.STRING },
    detectedField: { type: Type.STRING },
    experienceLevel: { type: Type.STRING },
    overallScore: { type: Type.NUMBER, description: 'Overall resume score out of 10 (e.g. 7.8)' },
    scoreBreakdown: {
      type: Type.OBJECT,
      properties: {
        formatting: { type: Type.NUMBER },
        content: { type: Type.NUMBER },
        skills: { type: Type.NUMBER },
        structure: { type: Type.NUMBER },
        relevance: { type: Type.NUMBER },
      },
      required: ['formatting', 'content', 'skills', 'structure', 'relevance'],
    },
    executiveSummary: { type: Type.STRING },
    extractedProfile: {
      type: Type.OBJECT,
      properties: {
        education: { type: Type.ARRAY, items: { type: Type.STRING } },
        technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
        softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
        workExperience: { type: Type.ARRAY, items: { type: Type.STRING } },
        projects: { type: Type.ARRAY, items: { type: Type.STRING } },
        certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
        achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'education',
        'technicalSkills',
        'softSkills',
        'workExperience',
        'projects',
        'certifications',
        'achievements',
      ],
    },
    atsCompatibility: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.NUMBER, description: 'ATS compatibility score from 0 to 100' },
        status: { type: Type.STRING, description: 'One of: Strong, Moderate, Needs Revision' },
        checks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              criterion: { type: Type.STRING },
              passed: { type: Type.BOOLEAN },
              detail: { type: Type.STRING },
            },
            required: ['criterion', 'passed', 'detail'],
          },
        },
        recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['score', 'status', 'checks', 'recommendations'],
    },
    improvementSuggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          section: { type: Type.STRING },
          priority: { type: Type.STRING, description: 'One of: High, Medium, Low' },
          issue: { type: Type.STRING },
          action: { type: Type.STRING },
          rewrittenExample: { type: Type.STRING },
        },
        required: ['section', 'priority', 'issue', 'action', 'rewrittenExample'],
      },
    },
    skillGapAnalysis: {
      type: Type.OBJECT,
      properties: {
        strongSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
        missingCriticalSkills: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skill: { type: Type.STRING },
              whyItMatters: { type: Type.STRING },
              learningTip: { type: Type.STRING },
            },
            required: ['skill', 'whyItMatters', 'learningTip'],
          },
        },
        emergingIndustrySkills: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['strongSkills', 'missingCriticalSkills', 'emergingIndustrySkills'],
    },
    industryComparison: {
      type: Type.OBJECT,
      properties: {
        benchmarkRole: { type: Type.STRING },
        alignmentScore: { type: Type.NUMBER, description: 'Alignment percentage from 0 to 100' },
        matchesIndustryExpectations: { type: Type.ARRAY, items: { type: Type.STRING } },
        gapsAgainstIndustry: { type: Type.ARRAY, items: { type: Type.STRING } },
        competitiveDifferentiators: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'benchmarkRole',
        'alignmentScore',
        'matchesIndustryExpectations',
        'gapsAgainstIndustry',
        'competitiveDifferentiators',
      ],
    },
    jobRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          role: { type: Type.STRING },
          fitPercentage: { type: Type.NUMBER },
          matchingStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          requiredUpskilling: { type: Type.ARRAY, items: { type: Type.STRING } },
          typicalIndustries: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'role',
          'fitPercentage',
          'matchingStrengths',
          'requiredUpskilling',
          'typicalIndustries',
        ],
      },
    },
  },
  required: [
    'candidateName',
    'detectedField',
    'experienceLevel',
    'overallScore',
    'scoreBreakdown',
    'executiveSummary',
    'extractedProfile',
    'atsCompatibility',
    'improvementSuggestions',
    'skillGapAnalysis',
    'industryComparison',
    'jobRecommendations',
  ],
};

export interface AnalyzeResumeParams {
  fileName: string;
  targetRole?: string;
  extractedText?: string;
  inlineFile?: {
    mimeType: string;
    base64Data: string;
  };
}

export async function analyzeResumeWithGemini(
  params: AnalyzeResumeParams
): Promise<ResumeAnalysisResult> {
  const ai = getAiClient();

  const systemInstruction = `You are the AI Resume Analyzer engine for GUIDE-FY, a universal career platform serving students, freshers, and professionals across ALL domains (Engineering, Medical, Commerce, Arts, Science, Law, Management, Agriculture, Design, Education, Hospitality, Media, Skilled Trades, and emerging fields).

CRITICAL RULES:
1. Extract ONLY information that genuinely appears in the provided resume. Do NOT invent jobs, degrees, projects, or achievements that are not present. If a section is missing from the resume, return an empty array for that section and note it in improvementSuggestions.
2. Score strictly and fairly out of 10 (with 1 decimal place, e.g., 6.8) based on formatting, content depth, skills clarity, structure, and role relevance.
3. Evaluate ATS compatibility realistically (0–100) checking standard headings, parseable layout, quantified impact metrics, keyword alignment, contact information completeness, and file/formatting hygiene (especially if analyzing a visual PDF or image resume).
4. Provide specific, concrete improvement suggestions with actual rewritten bullet examples tailored to this candidate's resume.
5. Perform an industry benchmark comparison against ${params.targetRole ? `the user's specified target role: "${params.targetRole}"` : 'the most suitable benchmark role for their field and career stage'}.
6. Suggest 3–4 realistic job roles aligned with their actual qualifications. For regulated professions (medicine, law, architecture, clinical psychology, etc.), clearly note licensing/degree prerequisites without implying eligibility if credentials are missing.
7. Never make unsupported guarantees about salaries or job placement.
8. Keep every explanation concise, specific, and scannable (1–2 crisp sentences per item, 4–5 ATS checks, 3–4 prioritized improvement suggestions, 3–4 missing skills) for fast, high-clarity output.`;

  const promptText = params.extractedText
    ? `Analyze the following resume (File: ${params.fileName})${params.targetRole ? ` and compare it against industry expectations for: ${params.targetRole}` : ''}.\n\n--- RESUME CONTENT START ---\n${params.extractedText.slice(0, 35000)}\n--- RESUME CONTENT END ---`
    : `Carefully read and OCR all text and visual layout details from the attached resume file (${params.fileName})${params.targetRole ? ` and compare it against industry expectations for: ${params.targetRole}` : ''}. Provide a comprehensive, accurate resume evaluation following the JSON schema.`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.inlineFile) {
    parts.push({
      inlineData: {
        mimeType: params.inlineFile.mimeType,
        data: params.inlineFile.base64Data,
      },
    });
  }
  parts.push({ text: promptText });

  const response = await generateWithQuotaFallback(ai, {
    contents: { parts },
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema: resumeResponseSchema,
  });

  const parsed = extractJsonObject(response.text ?? '{}');

  const normalizedAtsStatus =
    parsed.atsCompatibility?.status === 'Strong' ||
    parsed.atsCompatibility?.status === 'Moderate' ||
    parsed.atsCompatibility?.status === 'Needs Revision'
      ? parsed.atsCompatibility.status
      : parsed.atsCompatibility?.score >= 75
        ? 'Strong'
        : parsed.atsCompatibility?.score >= 50
          ? 'Moderate'
          : 'Needs Revision';

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    fileName: params.fileName,
    targetRoleInput: params.targetRole || undefined,
    candidateName: parsed.candidateName || 'Candidate',
    detectedField: parsed.detectedField || 'General',
    experienceLevel: parsed.experienceLevel || 'Early Career',
    overallScore: Number(clamp(Number(parsed.overallScore), 0, 10).toFixed(1)),
    scoreBreakdown: {
      formatting: Number(clamp(Number(parsed.scoreBreakdown?.formatting), 0, 10).toFixed(1)),
      content: Number(clamp(Number(parsed.scoreBreakdown?.content), 0, 10).toFixed(1)),
      skills: Number(clamp(Number(parsed.scoreBreakdown?.skills), 0, 10).toFixed(1)),
      structure: Number(clamp(Number(parsed.scoreBreakdown?.structure), 0, 10).toFixed(1)),
      relevance: Number(clamp(Number(parsed.scoreBreakdown?.relevance), 0, 10).toFixed(1)),
    },
    executiveSummary: parsed.executiveSummary || '',
    extractedProfile: {
      education: Array.isArray(parsed.extractedProfile?.education) ? parsed.extractedProfile.education : [],
      technicalSkills: Array.isArray(parsed.extractedProfile?.technicalSkills) ? parsed.extractedProfile.technicalSkills : [],
      softSkills: Array.isArray(parsed.extractedProfile?.softSkills) ? parsed.extractedProfile.softSkills : [],
      workExperience: Array.isArray(parsed.extractedProfile?.workExperience) ? parsed.extractedProfile.workExperience : [],
      projects: Array.isArray(parsed.extractedProfile?.projects) ? parsed.extractedProfile.projects : [],
      certifications: Array.isArray(parsed.extractedProfile?.certifications) ? parsed.extractedProfile.certifications : [],
      achievements: Array.isArray(parsed.extractedProfile?.achievements) ? parsed.extractedProfile.achievements : [],
    },
    atsCompatibility: {
      score: Math.round(clamp(Number(parsed.atsCompatibility?.score), 0, 100)),
      status: normalizedAtsStatus,
      checks: Array.isArray(parsed.atsCompatibility?.checks) ? parsed.atsCompatibility.checks : [],
      recommendations: Array.isArray(parsed.atsCompatibility?.recommendations)
        ? parsed.atsCompatibility.recommendations
        : [],
    },
    improvementSuggestions: Array.isArray(parsed.improvementSuggestions)
      ? parsed.improvementSuggestions.map((item: Record<string, unknown>) => ({
          section: String(item.section ?? 'General'),
          priority:
            item.priority === 'High' || item.priority === 'Medium' || item.priority === 'Low'
              ? item.priority
              : 'Medium',
          issue: String(item.issue ?? ''),
          action: String(item.action ?? ''),
          rewrittenExample: String(item.rewrittenExample ?? ''),
        }))
      : [],
    skillGapAnalysis: {
      strongSkills: Array.isArray(parsed.skillGapAnalysis?.strongSkills)
        ? parsed.skillGapAnalysis.strongSkills
        : [],
      missingCriticalSkills: Array.isArray(parsed.skillGapAnalysis?.missingCriticalSkills)
        ? parsed.skillGapAnalysis.missingCriticalSkills
        : [],
      emergingIndustrySkills: Array.isArray(parsed.skillGapAnalysis?.emergingIndustrySkills)
        ? parsed.skillGapAnalysis.emergingIndustrySkills
        : [],
    },
    industryComparison: {
      benchmarkRole: parsed.industryComparison?.benchmarkRole || params.targetRole || 'Target Industry Role',
      alignmentScore: Math.round(clamp(Number(parsed.industryComparison?.alignmentScore), 0, 100)),
      matchesIndustryExpectations: Array.isArray(parsed.industryComparison?.matchesIndustryExpectations)
        ? parsed.industryComparison.matchesIndustryExpectations
        : [],
      gapsAgainstIndustry: Array.isArray(parsed.industryComparison?.gapsAgainstIndustry)
        ? parsed.industryComparison.gapsAgainstIndustry
        : [],
      competitiveDifferentiators: Array.isArray(parsed.industryComparison?.competitiveDifferentiators)
        ? parsed.industryComparison.competitiveDifferentiators
        : [],
    },
    jobRecommendations: Array.isArray(parsed.jobRecommendations)
      ? parsed.jobRecommendations.map((job: Record<string, unknown>) => ({
          role: String(job.role ?? ''),
          fitPercentage: Math.round(clamp(Number(job.fitPercentage), 0, 100)),
          matchingStrengths: Array.isArray(job.matchingStrengths)
            ? job.matchingStrengths.map(String)
            : [],
          requiredUpskilling: Array.isArray(job.requiredUpskilling)
            ? job.requiredUpskilling.map(String)
            : [],
          typicalIndustries: Array.isArray(job.typicalIndustries)
            ? job.typicalIndustries.map(String)
            : [],
        }))
      : [],
  };
}

const careerGuidanceSchema = {
  type: Type.OBJECT,
  properties: {
    detectedDomain: { type: Type.STRING },
    profileSummary: { type: Type.STRING },
    regulatedFieldNotice: {
      type: Type.STRING,
      description:
        'Explicit licensing, degree, board exam, or registration requirements if the user field or recommended careers involve regulated professions (Medicine, Law, Architecture, Pharmacy, CPA, Teaching, etc.). If non-regulated, note standard voluntary certifications or entry expectations clearly.',
    },
    careerPaths: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          fitType: {
            type: Type.STRING,
            description: 'One of: Primary Alignment, Interdisciplinary, Career Pivot',
          },
          matchReason: { type: Type.STRING },
          requiredQualifications: { type: Type.STRING },
          transitionRequirements: { type: Type.STRING },
          typicalEntryPath: { type: Type.STRING },
          keyResponsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
          demandOutlook: { type: Type.STRING },
        },
        required: [
          'title',
          'fitType',
          'matchReason',
          'requiredQualifications',
          'transitionRequirements',
          'typicalEntryPath',
          'keyResponsibilities',
          'demandOutlook',
        ],
      },
    },
    higherEducation: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          program: { type: Type.STRING },
          type: {
            type: Type.STRING,
            description:
              'One of: Postgraduate Degree, Professional Certification, Licensing / Exam, Specialized Course',
          },
          relevance: { type: Type.STRING },
          eligibilityRequirements: { type: Type.STRING },
        },
        required: ['program', 'type', 'relevance', 'eligibilityRequirements'],
      },
    },
    skillRoadmap: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stage: { type: Type.STRING, description: 'One of: Beginner, Intermediate, Advanced' },
          timeframe: { type: Type.STRING },
          focus: { type: Type.STRING },
          skillsToBuild: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedCourses: { type: Type.ARRAY, items: { type: Type.STRING } },
          certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
          practicalProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
          milestone: { type: Type.STRING },
        },
        required: [
          'stage',
          'timeframe',
          'focus',
          'skillsToBuild',
          'recommendedCourses',
          'certifications',
          'practicalProjects',
          'milestone',
        ],
      },
    },
    marketInsights: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          observation: { type: Type.STRING },
          inDemandSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['topic', 'observation', 'inDemandSkills'],
      },
    },
    actionableNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
    youtubeTopics: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '4 highly specific field-aligned YouTube learning topics to search for real videos',
    },
    accuracyDisclaimer: { type: Type.STRING },
  },
  required: [
    'detectedDomain',
    'profileSummary',
    'regulatedFieldNotice',
    'careerPaths',
    'higherEducation',
    'skillRoadmap',
    'marketInsights',
    'actionableNextSteps',
    'youtubeTopics',
    'accuracyDisclaimer',
  ],
};

async function queryRealYouTubeVideos(
  query: string,
  matchedTopic: string,
  limit = 3
): Promise<VerifiedVideoResource[]> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) return [];

  const targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}`;
  const res = await fetch(targetUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(6000),
  });

  if (!res.ok) return [];
  const html = await res.text();
  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!match) return [];

  const data = JSON.parse(match[1]);
  const results: VerifiedVideoResource[] = [];
  const seenIds = new Set<string>();
  const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object' || results.length >= limit) return;
    const rec = node as Record<string, any>;
    if (rec.videoRenderer?.videoId && rec.videoRenderer?.title?.runs?.[0]?.text) {
      const videoId = String(rec.videoRenderer.videoId);
      const title = String(rec.videoRenderer.title.runs[0].text).trim();
      const channel =
        String(
          rec.videoRenderer.ownerText?.runs?.[0]?.text ||
            rec.videoRenderer.longBylineText?.runs?.[0]?.text ||
            'YouTube'
        ).trim();
      if (videoIdPattern.test(videoId) && title && !seenIds.has(videoId)) {
        seenIds.add(videoId);
        results.push({
          title,
          channel,
          url: `https://www.youtube.com/watch?v=${videoId}`,
          matchedTopic,
          reason: `Verified YouTube guide for ${matchedTopic}.`,
          linkType: 'Verified Video',
        });
      }
      return;
    }
    for (const val of Object.values(rec)) {
      if (results.length >= limit) break;
      walk(val);
    }
  };

  walk(data);
  return results;
}

async function fetchVerifiedYouTubeAndResources(
  _ai: GoogleGenAI,
  domain: string,
  specialization: string,
  careerTitles: string[],
  youtubeTopics: string[]
): Promise<{ youtubeVideos: VerifiedVideoResource[]; verifiedResources: VerifiedWebResource[] }> {
  const primaryTopic = specialization || domain;
  const secondaryTopic = youtubeTopics[1] || careerTitles[1] || primaryTopic;

  const queries = [
    { q: `${primaryTopic} career roadmap guide`, topic: primaryTopic },
    { q: `${secondaryTopic} complete tutorial course`, topic: secondaryTopic },
  ];

  try {
    const batches = await Promise.all(
      queries.map(({ q, topic }) => queryRealYouTubeVideos(q, topic, 3).catch(() => []))
    );

    const merged: VerifiedVideoResource[] = [];
    const seenUrls = new Set<string>();
    for (const batch of batches) {
      for (const vid of batch) {
        if (!seenUrls.has(vid.url) && isSafeHttpUrl(vid.url)) {
          seenUrls.add(vid.url);
          merged.push(vid);
        }
      }
    }

    const verifiedResources: VerifiedWebResource[] = queries.map(({ q, topic }) => ({
      title: `Explore more "${topic}" playlists & lectures on YouTube`,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      domain: 'youtube.com',
    }));

    return {
      youtubeVideos: merged.slice(0, 6),
      verifiedResources,
    };
  } catch (err) {
    console.warn('YouTube search retrieval error:', err);
    return { youtubeVideos: [], verifiedResources: [] };
  }
}

export async function generateCareerGuidanceWithGemini(
  input: CareerProfileInput
): Promise<CareerGuidanceResult> {
  const ai = getAiClient();

  const systemInstruction = `You are the intelligent universal career guidance engine of GUIDE-FY.
You provide personalized, accurate, field-specific career guidance for users from ALL educational backgrounds and professional domains (Engineering, Medical, Commerce, Arts, Science, Law, Management, Agriculture, Design, Education, Hospitality, Media, Skilled Trades, Policy, and emerging fields).

MANDATORY RULES:
1. UNIVERSAL FIELD SUPPORT & DYNAMIC RECOGNITION: Dynamically identify the user's exact educational domain, specialization, qualifications, interests, and goals. Accept custom qualifications and never restrict recommendations to tech/software unless the user is actually in tech or explicitly asked to explore it.
2. PERSONALIZED RECOMMENDATIONS: Tailor career opportunities, higher education, certifications, and skills strictly to the user's background and stated interests.
3. LEARNING ROADMAP: Provide exactly 3 stages ("Beginner", "Intermediate", "Advanced") with concrete skills, courses, certifications, practical projects, and a clear milestone for each stage.
4. QUALIFICATION & ELIGIBILITY ACCURACY: Clearly explain required degrees, entrance/board exams, licensing, and registrations for regulated professions (e.g., Medicine, Nursing, Law, Pharmacy, Architecture, Accountancy/CPA/CA, Civil Services, Teaching). Never imply professional eligibility without meeting legal/regulatory prerequisites.
5. FLEXIBLE CAREER EXPLORATION: Suggest 4 career paths. Include primary field alignments, interdisciplinary options, and (especially if exploreOutsideField is true) 1–2 realistic cross-field pivots clearly stating the transition qualifications or training required.
6. HONESTY & ACCURACY: Never make unsupported promises about salaries, guaranteed placements, or admissions. Clearly separate verified credential facts from general strategic advice.
7. CONCISENESS: Keep descriptions crisp and actionable (1–2 sentences per field, 3–4 higher education options, 3–4 concise bullet items per roadmap stage) so the roadmap is fast and scannable.`;

  const userPrompt = `Generate comprehensive personalized career guidance for:
- Full Name: ${input.fullName}
- Current Educational Qualification: ${input.education}
- Specialization / Branch: ${input.specialization}
- Areas of Interest: ${input.interests}
- Technical / Domain Skills: ${input.technicalSkills || 'Not specified'}
- Non-Technical / Transferable Skills: ${input.nonTechnicalSkills || 'Not specified'}
- Career Goals: ${input.careerGoals || 'Open to exploring strong-fit paths'}
- Open to exploring careers outside current field: ${input.exploreOutsideField ? 'Yes — include viable pivot options with explicit bridge qualifications required' : 'Focus primarily on current field and closely adjacent interdisciplinary roles'}`;

  const [structuredResponse, mediaResults] = await Promise.all([
    generateWithQuotaFallback(ai, {
      contents: userPrompt,
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: careerGuidanceSchema,
    }),
    fetchVerifiedYouTubeAndResources(
      ai,
      input.education,
      input.specialization,
      [input.specialization, input.careerGoals || input.interests],
      [input.specialization, input.interests, input.careerGoals].filter(Boolean)
    ),
  ]);

  const parsed = extractJsonObject(structuredResponse.text ?? '{}');

  const detectedDomain = parsed.detectedDomain || input.specialization || input.education;
  const careerPaths = Array.isArray(parsed.careerPaths) ? parsed.careerPaths : [];
  const { youtubeVideos, verifiedResources } = mediaResults;

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    input,
    detectedDomain,
    profileSummary: parsed.profileSummary || '',
    regulatedFieldNotice: parsed.regulatedFieldNotice || '',
    careerPaths: careerPaths.map((p: Record<string, unknown>) => ({
      title: String(p.title ?? ''),
      fitType:
        p.fitType === 'Primary Alignment' ||
        p.fitType === 'Interdisciplinary' ||
        p.fitType === 'Career Pivot'
          ? p.fitType
          : 'Primary Alignment',
      matchReason: String(p.matchReason ?? ''),
      requiredQualifications: String(p.requiredQualifications ?? ''),
      transitionRequirements: String(p.transitionRequirements ?? ''),
      typicalEntryPath: String(p.typicalEntryPath ?? ''),
      keyResponsibilities: Array.isArray(p.keyResponsibilities)
        ? p.keyResponsibilities.map(String)
        : [],
      demandOutlook: String(p.demandOutlook ?? ''),
    })),
    higherEducation: Array.isArray(parsed.higherEducation)
      ? parsed.higherEducation.map((h: Record<string, unknown>) => ({
          program: String(h.program ?? ''),
          type:
            h.type === 'Postgraduate Degree' ||
            h.type === 'Professional Certification' ||
            h.type === 'Licensing / Exam' ||
            h.type === 'Specialized Course'
              ? h.type
              : 'Specialized Course',
          relevance: String(h.relevance ?? ''),
          eligibilityRequirements: String(h.eligibilityRequirements ?? ''),
        }))
      : [],
    skillRoadmap: Array.isArray(parsed.skillRoadmap)
      ? parsed.skillRoadmap.map((s: Record<string, unknown>, idx: number) => ({
          stage:
            s.stage === 'Beginner' || s.stage === 'Intermediate' || s.stage === 'Advanced'
              ? s.stage
              : idx === 0
                ? 'Beginner'
                : idx === 1
                  ? 'Intermediate'
                  : 'Advanced',
          timeframe: String(s.timeframe ?? ''),
          focus: String(s.focus ?? ''),
          skillsToBuild: Array.isArray(s.skillsToBuild) ? s.skillsToBuild.map(String) : [],
          recommendedCourses: Array.isArray(s.recommendedCourses)
            ? s.recommendedCourses.map(String)
            : [],
          certifications: Array.isArray(s.certifications) ? s.certifications.map(String) : [],
          practicalProjects: Array.isArray(s.practicalProjects)
            ? s.practicalProjects.map(String)
            : [],
          milestone: String(s.milestone ?? ''),
        }))
      : [],
    marketInsights: Array.isArray(parsed.marketInsights)
      ? parsed.marketInsights.map((m: Record<string, unknown>) => ({
          topic: String(m.topic ?? ''),
          observation: String(m.observation ?? ''),
          inDemandSkills: Array.isArray(m.inDemandSkills) ? m.inDemandSkills.map(String) : [],
        }))
      : [],
    actionableNextSteps: Array.isArray(parsed.actionableNextSteps)
      ? parsed.actionableNextSteps.map(String)
      : [],
    youtubeVideos,
    verifiedResources,
    accuracyDisclaimer:
      parsed.accuracyDisclaimer ||
      'Career recommendations are personalized educational guidance and do not guarantee employment, admissions, or compensation outcomes. Always verify official licensing and university eligibility rules with accredited bodies.',
  };
}

export async function careerChatWithGemini(params: {
  messages: Array<{ role: 'user' | 'model'; text: string }>;
  contextSummary?: string;
}): Promise<{ reply: string; sources: VerifiedWebResource[] }> {
  const ai = getAiClient();

  const systemInstruction = `You are the GUIDE-FY AI Career Counselor — a practical, deeply knowledgeable advisor supporting students, freshers, and professionals across ALL fields (Engineering, Medical, Commerce, Arts, Science, Law, Management, Agriculture, Design, Education, Hospitality, Media, and emerging industries).

RULES:
- Give clear, structured, actionable career, resume, interview, higher-education, and skill-development advice.
- Clearly state required degrees, exams, and licenses for regulated professions (medicine, law, architecture, accountancy, etc.) without implying eligibility without credentials.
- Avoid unsupported promises about salaries, admissions, or guaranteed placement.
- Never fabricate URLs or video links.
- Keep responses well-organized with short paragraphs and concise bullet points.${params.contextSummary ? `\n\nUSER CONTEXT FROM THEIR GUIDE-FY SESSION:\n${params.contextSummary.slice(0, 3000)}` : ''}`;

  const contents = params.messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const response = await generateWithQuotaFallback(ai, {
    contents,
    systemInstruction,
  });

  return {
    reply: (
      response.text ??
      'I could not generate a response right now. Please try rephrasing your question.'
    ).trim(),
    sources: [],
  };
}
