import type {
  CareerGuidanceResult,
  ChatMessage,
  ResumeAnalysisResult,
} from '../types/guidefy';

const RESUME_HISTORY_KEY = 'guidefy_resume_history_v1';
const CAREER_HISTORY_KEY = 'guidefy_career_history_v1';
const CHAT_HISTORY_KEY = 'guidefy_chat_history_v1';

export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function loadResumeHistory(): ResumeAnalysisResult[] {
  try {
    const raw = localStorage.getItem(RESUME_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveResumeHistory(items: ResumeAnalysisResult[]): void {
  try {
    localStorage.setItem(RESUME_HISTORY_KEY, JSON.stringify(items.slice(0, 15)));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadCareerHistory(): CareerGuidanceResult[] {
  try {
    const raw = localStorage.getItem(CAREER_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCareerHistory(items: CareerGuidanceResult[]): void {
  try {
    localStorage.setItem(CAREER_HISTORY_KEY, JSON.stringify(items.slice(0, 15)));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadChatHistory(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: ChatMessage[]): void {
  try {
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(messages.slice(-40)));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function buildResumeMarkdownReport(report: ResumeAnalysisResult): string {
  const lines: string[] = [
    `# GUIDE-FY Resume Evaluation Report`,
    ``,
    `- **Candidate:** ${report.candidateName}`,
    `- **Source File:** ${report.fileName}`,
    `- **Detected Field:** ${report.detectedField}`,
    `- **Experience Level:** ${report.experienceLevel}`,
    `- **Analyzed On:** ${formatShortDate(report.createdAt)}`,
    `- **Overall Score:** ${report.overallScore.toFixed(1)} / 10`,
    `- **ATS Compatibility:** ${report.atsCompatibility.score}% (${report.atsCompatibility.status})`,
    ``,
    `## Executive Summary`,
    report.executiveSummary,
    ``,
    `## Score Breakdown (Out of 10)`,
    `- Formatting: ${report.scoreBreakdown.formatting.toFixed(1)} / 10`,
    `- Content Depth: ${report.scoreBreakdown.content.toFixed(1)} / 10`,
    `- Skills Clarity: ${report.scoreBreakdown.skills.toFixed(1)} / 10`,
    `- Structure: ${report.scoreBreakdown.structure.toFixed(1)} / 10`,
    `- Role Relevance: ${report.scoreBreakdown.relevance.toFixed(1)} / 10`,
    ``,
    `## Industry Benchmark Comparison (${report.industryComparison.benchmarkRole})`,
    `- **Alignment Score:** ${report.industryComparison.alignmentScore}%`,
    ``,
    `### Meets Industry Expectations`,
    ...report.industryComparison.matchesIndustryExpectations.map((m) => `- ${m}`),
    ``,
    `### Gaps Against Industry Expectations`,
    ...report.industryComparison.gapsAgainstIndustry.map((g) => `- ${g}`),
    ``,
    `## ATS Compatibility Checks`,
    ...report.atsCompatibility.checks.map(
      (c) => `- [${c.passed ? 'PASS' : 'NEEDS ATTENTION'}] **${c.criterion}**: ${c.detail}`
    ),
    ``,
    `### ATS Recommendations`,
    ...report.atsCompatibility.recommendations.map((r) => `- ${r}`),
    ``,
    `## Priority Improvement Suggestions`,
    ...report.improvementSuggestions.flatMap((s) => [
      `### ${s.section} (${s.priority} Priority)`,
      `- **Issue:** ${s.issue}`,
      `- **Action:** ${s.action}`,
      s.rewrittenExample ? `- **Suggested Rewrite:** ${s.rewrittenExample}` : '',
      ``,
    ]),
    `## Skill Gap Analysis`,
    `- **Strong Skills:** ${report.skillGapAnalysis.strongSkills.join(', ') || 'None detected'}`,
    `- **Emerging Industry Skills:** ${report.skillGapAnalysis.emergingIndustrySkills.join(', ') || 'None listed'}`,
    ``,
    `### Recommended Missing Skills`,
    ...report.skillGapAnalysis.missingCriticalSkills.map(
      (s) => `- **${s.skill}**: ${s.whyItMatters} — *Tip:* ${s.learningTip}`
    ),
    ``,
    `## Recommended Job Roles`,
    ...report.jobRecommendations.map(
      (j) =>
        `- **${j.role}** (${j.fitPercentage}% alignment) — Industries: ${j.typicalIndustries.join(', ')}\n  - Strengths: ${j.matchingStrengths.join('; ')}\n  - Upskilling: ${j.requiredUpskilling.join('; ')}`
    ),
    ``,
    `---`,
    `Generated by GUIDE-FY — Analyze. Improve. Explore. Achieve.`,
  ];

  return lines.join('\n');
}

export function buildCareerMarkdownReport(plan: CareerGuidanceResult): string {
  const lines: string[] = [
    `# GUIDE-FY Universal Career Guidance Plan`,
    ``,
    `- **Prepared For:** ${plan.input.fullName}`,
    `- **Education:** ${plan.input.education} (${plan.input.specialization})`,
    `- **Detected Domain:** ${plan.detectedDomain}`,
    `- **Generated On:** ${formatShortDate(plan.createdAt)}`,
    ``,
    `## Profile Synthesis`,
    plan.profileSummary,
    ``,
    `## Qualification & Licensing Advisory`,
    plan.regulatedFieldNotice,
    ``,
    `## Recommended Career Paths`,
    ...plan.careerPaths.flatMap((p) => [
      `### ${p.title} (${p.fitType})`,
      `- **Why It Fits:** ${p.matchReason}`,
      `- **Required Qualifications:** ${p.requiredQualifications}`,
      p.transitionRequirements ? `- **Transition / Bridge Requirements:** ${p.transitionRequirements}` : '',
      `- **Typical Entry Path:** ${p.typicalEntryPath}`,
      `- **Demand Outlook:** ${p.demandOutlook}`,
      ``,
    ]),
    `## Higher Education & Certifications`,
    ...plan.higherEducation.map(
      (h) => `- **${h.program}** (${h.type}): ${h.relevance} — *Eligibility:* ${h.eligibilityRequirements}`
    ),
    ``,
    `## Step-by-Step Learning Roadmap`,
    ...plan.skillRoadmap.flatMap((s) => [
      `### ${s.stage} Stage (${s.timeframe}) — ${s.focus}`,
      `- **Skills:** ${s.skillsToBuild.join(', ')}`,
      `- **Courses:** ${s.recommendedCourses.join('; ')}`,
      `- **Certifications:** ${s.certifications.join('; ') || 'Optional at this stage'}`,
      `- **Practical Projects:** ${s.practicalProjects.join('; ')}`,
      `- **Milestone:** ${s.milestone}`,
      ``,
    ]),
    `## Field-Specific YouTube Learning Videos`,
    ...plan.youtubeVideos.map(
      (v) => `- **${v.title}** (${v.channel}) — ${v.reason} — ${v.url}`
    ),
    ``,
    `## Immediate Actionable Next Steps`,
    ...plan.actionableNextSteps.map((step, i) => `${i + 1}. ${step}`),
    ``,
    `---`,
    plan.accuracyDisclaimer,
  ];

  return lines.join('\n');
}

export function triggerTextDownload(filename: string, content: string, mimeType = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
