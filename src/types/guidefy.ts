export interface ResumeScoreBreakdown {
  formatting: number;
  content: number;
  skills: number;
  structure: number;
  relevance: number;
}

export interface ExtractedResumeProfile {
  education: string[];
  technicalSkills: string[];
  softSkills: string[];
  workExperience: string[];
  projects: string[];
  certifications: string[];
  achievements: string[];
}

export interface AtsCheckItem {
  criterion: string;
  passed: boolean;
  detail: string;
}

export interface AtsCompatibilityReport {
  score: number;
  status: 'Strong' | 'Moderate' | 'Needs Revision';
  checks: AtsCheckItem[];
  recommendations: string[];
}

export interface ImprovementSuggestion {
  section: string;
  priority: 'High' | 'Medium' | 'Low';
  issue: string;
  action: string;
  rewrittenExample: string;
}

export interface MissingSkillItem {
  skill: string;
  whyItMatters: string;
  learningTip: string;
}

export interface SkillGapAnalysis {
  strongSkills: string[];
  missingCriticalSkills: MissingSkillItem[];
  emergingIndustrySkills: string[];
}

export interface IndustryComparison {
  benchmarkRole: string;
  alignmentScore: number;
  matchesIndustryExpectations: string[];
  gapsAgainstIndustry: string[];
  competitiveDifferentiators: string[];
}

export interface JobRecommendation {
  role: string;
  fitPercentage: number;
  matchingStrengths: string[];
  requiredUpskilling: string[];
  typicalIndustries: string[];
}

export interface ResumeAnalysisResult {
  id: string;
  createdAt: string;
  fileName: string;
  targetRoleInput?: string;
  candidateName: string;
  detectedField: string;
  experienceLevel: string;
  overallScore: number;
  scoreBreakdown: ResumeScoreBreakdown;
  executiveSummary: string;
  extractedProfile: ExtractedResumeProfile;
  atsCompatibility: AtsCompatibilityReport;
  improvementSuggestions: ImprovementSuggestion[];
  skillGapAnalysis: SkillGapAnalysis;
  industryComparison: IndustryComparison;
  jobRecommendations: JobRecommendation[];
}

export interface CareerProfileInput {
  fullName: string;
  interests: string;
  education: string;
  specialization: string;
  technicalSkills: string;
  nonTechnicalSkills: string;
  careerGoals: string;
  exploreOutsideField: boolean;
}

export interface CareerPathOption {
  title: string;
  fitType: 'Primary Alignment' | 'Interdisciplinary' | 'Career Pivot';
  matchReason: string;
  requiredQualifications: string;
  transitionRequirements: string;
  typicalEntryPath: string;
  keyResponsibilities: string[];
  demandOutlook: string;
}

export interface HigherEducationOption {
  program: string;
  type: 'Postgraduate Degree' | 'Professional Certification' | 'Licensing / Exam' | 'Specialized Course';
  relevance: string;
  eligibilityRequirements: string;
}

export interface RoadmapStage {
  stage: 'Beginner' | 'Intermediate' | 'Advanced';
  timeframe: string;
  focus: string;
  skillsToBuild: string[];
  recommendedCourses: string[];
  certifications: string[];
  practicalProjects: string[];
  milestone: string;
}

export interface MarketInsightItem {
  topic: string;
  observation: string;
  inDemandSkills: string[];
}

export interface VerifiedVideoResource {
  title: string;
  channel: string;
  url: string;
  matchedTopic: string;
  reason: string;
  linkType: 'Verified Video' | 'Verified YouTube Search';
}

export interface VerifiedWebResource {
  title: string;
  url: string;
  domain: string;
}

export interface CareerGuidanceResult {
  id: string;
  createdAt: string;
  input: CareerProfileInput;
  detectedDomain: string;
  profileSummary: string;
  regulatedFieldNotice: string;
  careerPaths: CareerPathOption[];
  higherEducation: HigherEducationOption[];
  skillRoadmap: RoadmapStage[];
  marketInsights: MarketInsightItem[];
  actionableNextSteps: string[];
  youtubeVideos: VerifiedVideoResource[];
  verifiedResources: VerifiedWebResource[];
  accuracyDisclaimer: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: string;
  sources?: VerifiedWebResource[];
}

export type WorkspaceView = 'dashboard' | 'resume' | 'career' | 'chat';
