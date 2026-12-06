import {
  AlertCircle,
  Download,
  ExternalLink,
  PlayCircle,
  Printer,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import type { CareerGuidanceResult, CareerProfileInput } from '../types/guidefy';
import { apiGenerateCareerGuidance } from '../utils/api';
import {
  buildCareerMarkdownReport,
  formatShortDate,
  isSafeExternalUrl,
  triggerTextDownload,
} from '../utils/storage';

interface CareerGuidanceViewProps {
  activePlan: CareerGuidanceResult | null;
  onGuidanceGenerated: (plan: CareerGuidanceResult) => void;
  onClearActive: () => void;
  onAskMentor: (prompt: string) => void;
}

type CareerTab = 'paths' | 'roadmap' | 'education' | 'videos' | 'market';

const PRESET_PROFILES: Array<{ label: string; data: CareerProfileInput }> = [
  {
    label: 'Biotechnology / Healthcare',
    data: {
      fullName: 'Ananya Deshmukh',
      education: 'B.Sc. in Biotechnology (Final Year)',
      specialization: 'Molecular Biology & Clinical Diagnostics',
      interests: 'Clinical trials, genomics, public health policy, medical writing',
      technicalSkills: 'PCR, gel electrophoresis, R basics, bioinformatics databases, lab QA',
      nonTechnicalSkills: 'Scientific writing, literature review, attention to detail, teamwork',
      careerGoals: 'Work in clinical research or pursue specialized postgraduate studies',
      exploreOutsideField: true,
    },
  },
  {
    label: 'Commerce & Finance',
    data: {
      fullName: 'Rohan Kulkarni',
      education: 'B.Com (Honours)',
      specialization: 'Accounting, Taxation & Corporate Finance',
      interests: 'Financial modeling, equity research, forensic accounting, fintech compliance',
      technicalSkills: 'Excel, Tally, financial statement analysis, GST & direct tax basics, SQL',
      nonTechnicalSkills: 'Analytical communication, ethical judgment, client presentation',
      careerGoals: 'Build a career in investment analysis or corporate advisory',
      exploreOutsideField: true,
    },
  },
  {
    label: 'Law & Public Policy',
    data: {
      fullName: 'Meera Krishnan',
      education: 'B.A. LL.B. (4th Year)',
      specialization: 'Intellectual Property & Technology Law',
      interests: 'Data privacy regulation, media licensing, corporate contracts, legal research',
      technicalSkills: 'Case law research (SCC Online, Manupatra), contract drafting, legal memos',
      nonTechnicalSkills: 'Oral advocacy, negotiation, critical reading, structured writing',
      careerGoals: 'Practice IP/privacy law or work in regulatory policy advisory',
      exploreOutsideField: false,
    },
  },
  {
    label: 'Architecture & Design',
    data: {
      fullName: 'Kabir Verma',
      education: 'B.Des in Industrial & Product Design',
      specialization: 'Sustainable Consumer Products & Ergonomics',
      interests: 'Circular materials, CAD prototyping, human-centered UX, design research',
      technicalSkills: 'SolidWorks, Rhino 3D, KeyShot, Figma, physical prototyping, material testing',
      nonTechnicalSkills: 'User interviewing, visual storytelling, design critique',
      careerGoals: 'Join an industrial design studio or transition into hardware-UX design',
      exploreOutsideField: true,
    },
  },
];

const EMPTY_FORM: CareerProfileInput = {
  fullName: '',
  education: '',
  specialization: '',
  interests: '',
  technicalSkills: '',
  nonTechnicalSkills: '',
  careerGoals: '',
  exploreOutsideField: true,
};

export function CareerGuidanceView({
  activePlan,
  onGuidanceGenerated,
  onClearActive,
  onAskMentor,
}: CareerGuidanceViewProps) {
  const [form, setForm] = useState<CareerProfileInput>(activePlan?.input ?? EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CareerTab>('paths');
  const [fitFilter, setFitFilter] = useState<
    'All' | 'Primary Alignment' | 'Interdisciplinary' | 'Career Pivot'
  >('All');

  const updateField = <K extends keyof CareerProfileInput>(
    key: K,
    value: CareerProfileInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (
      !form.fullName.trim() ||
      !form.education.trim() ||
      !form.specialization.trim() ||
      !form.interests.trim()
    ) {
      setError(
        'Please complete Full Name, Current Educational Qualification, Specialization / Branch, and Areas of Interest.'
      );
      return;
    }

    setIsLoading(true);
    try {
      const result = await apiGenerateCareerGuidance(form);
      setActiveTab('paths');
      setFitFilter('All');
      onGuidanceGenerated(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate career guidance right now.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadPlan = () => {
    if (!activePlan) return;
    const markdown = buildCareerMarkdownReport(activePlan);
    const slug = activePlan.input.fullName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    triggerTextDownload(`guidefy-career-roadmap-${slug || 'plan'}.md`, markdown);
  };

  const filteredPaths =
    activePlan?.careerPaths.filter((p) => fitFilter === 'All' || p.fitType === fitFilter) ?? [];

  return (
    <div className="space-y-8">
      {/* Universal Career Intake Form */}
      <section className="bg-white border border-[#E4E2F0] rounded-xl p-6 lg:p-8 no-print">
        <div className="pb-6 border-b border-[#EFEDF7] space-y-3">
          <div>
            <h1 className="text-xl lg:text-2xl font-bold text-[#141124]">
              Universal AI Career Guidance
            </h1>
            <p className="text-sm text-[#544F6B] mt-1 max-w-3xl">
              Enter any educational qualification and specialization—Engineering, Medicine, Law,
              Commerce, Arts, Science, Management, Agriculture, Design, Education, Hospitality,
              Media, or custom emerging fields.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-[#6B6584] mr-1">Try a sample profile:</span>
            {PRESET_PROFILES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setForm(preset.data);
                  setError(null);
                }}
                className="px-2.5 py-1 text-xs font-medium text-[#4C1D95] bg-[#F3F0FF] hover:bg-[#E7E0FF] rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="cg-name" className="text-xs font-medium text-[#3C3752]">
                Full Name *
              </label>
              <input
                id="cg-name"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2 text-sm text-[#141124] bg-white border border-[#E4E2F0] rounded-lg focus:outline-none focus:border-[#6D28D9] transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cg-education" className="text-xs font-medium text-[#3C3752]">
                Current Educational Qualification *
              </label>
              <input
                id="cg-education"
                type="text"
                required
                value={form.education}
                onChange={(e) => updateField('education', e.target.value)}
                placeholder="e.g., B.Tech, MBBS, B.Com, B.A. Psychology, LL.B., Diploma in Culinary Arts"
                className="w-full px-3.5 py-2 text-sm text-[#141124] bg-white border border-[#E4E2F0] rounded-lg focus:outline-none focus:border-[#6D28D9] transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cg-spec" className="text-xs font-medium text-[#3C3752]">
                Specialization or Branch *
              </label>
              <input
                id="cg-spec"
                type="text"
                required
                value={form.specialization}
                onChange={(e) => updateField('specialization', e.target.value)}
                placeholder="e.g., Agronomy, Corporate Law, Clinical Nursing, Data Science, Film Production"
                className="w-full px-3.5 py-2 text-sm text-[#141124] bg-white border border-[#E4E2F0] rounded-lg focus:outline-none focus:border-[#6D28D9] transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cg-interests" className="text-xs font-medium text-[#3C3752]">
                Areas of Interest *
              </label>
              <input
                id="cg-interests"
                type="text"
                required
                value={form.interests}
                onChange={(e) => updateField('interests', e.target.value)}
                placeholder="e.g., Sustainable farming, hospital management, investigative journalism, AI"
                className="w-full px-3.5 py-2 text-sm text-[#141124] bg-white border border-[#E4E2F0] rounded-lg focus:outline-none focus:border-[#6D28D9] transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cg-tech" className="text-xs font-medium text-[#3C3752]">
                Technical & Domain Skills
              </label>
              <input
                id="cg-tech"
                type="text"
                value={form.technicalSkills}
                onChange={(e) => updateField('technicalSkills', e.target.value)}
                placeholder="e.g., Clinical diagnostics, AutoCAD, Financial modeling, Adobe Premiere, Python"
                className="w-full px-3.5 py-2 text-sm text-[#141124] bg-white border border-[#E4E2F0] rounded-lg focus:outline-none focus:border-[#6D28D9] transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cg-nontech" className="text-xs font-medium text-[#3C3752]">
                Non-Technical & Transferable Skills
              </label>
              <input
                id="cg-nontech"
                type="text"
                value={form.nonTechnicalSkills}
                onChange={(e) => updateField('nonTechnicalSkills', e.target.value)}
                placeholder="e.g., Public speaking, research, negotiation, leadership, client empathy"
                className="w-full px-3.5 py-2 text-sm text-[#141124] bg-white border border-[#E4E2F0] rounded-lg focus:outline-none focus:border-[#6D28D9] transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cg-goals" className="text-xs font-medium text-[#3C3752]">
              Career Goals (Optional)
            </label>
            <textarea
              id="cg-goals"
              rows={2}
              value={form.careerGoals}
              onChange={(e) => updateField('careerGoals', e.target.value)}
              placeholder="Share what kind of work, work environment, postgraduate path, or long-term impact you want to explore..."
              className="w-full px-3.5 py-2 text-sm text-[#141124] bg-white border border-[#E4E2F0] rounded-lg focus:outline-none focus:border-[#6D28D9] transition-colors resize-y"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2.5 text-sm text-[#3C3752] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.exploreOutsideField}
                onChange={(e) => updateField('exploreOutsideField', e.target.checked)}
                className="w-4 h-4 rounded border-[#CFCBE3] accent-[#6D28D9]"
              />
              <span>
                Include cross-field career pivot options (with explicit bridge qualifications)
              </span>
            </label>

            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#6D28D9] hover:bg-[#5B21B6] disabled:bg-[#A8A2C2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLoading ? 'Building Roadmap & Finding Videos...' : 'Generate Career Guidance'}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}
        </form>
      </section>

      {/* Loading Skeleton */}
      {isLoading && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
          <div className="space-y-2">
            <div className="h-5 w-60 bg-slate-200 rounded animate-pulse" />
            <div className="h-4 w-96 bg-slate-100 rounded animate-pulse" />
          </div>
          <p className="text-xs text-slate-500">
            Analyzing your educational profile, mapping structured Beginner-to-Advanced stages, and
            retrieving verified YouTube learning resources...
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-2.5">
                <div className="h-4 w-32 bg-slate-200 rounded animate-pulse" />
                <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
                <div className="h-3 w-5/6 bg-slate-100 rounded animate-pulse" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Results Workspace */}
      {activePlan && !isLoading && (
        <section className="bg-white border border-slate-200 rounded-xl">
          {/* Header */}
          <div className="p-6 lg:p-8 border-b border-slate-100 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{activePlan.detectedDomain}</span>
                <span aria-hidden="true">·</span>
                <span>{activePlan.input.education}</span>
                <span aria-hidden="true">·</span>
                <span>{activePlan.input.specialization}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatShortDate(activePlan.createdAt)}
                </span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                Career Roadmap for {activePlan.input.fullName}
              </h2>
              <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                {activePlan.profileSummary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
              <button
                type="button"
                onClick={handleDownloadPlan}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#D9F99D] bg-[#141124] hover:bg-[#231E3D] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Plan
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141124] bg-white border border-[#D4D0E5] hover:bg-[#F7F6FB] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={onClearActive}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#6B6584] hover:text-[#141124] transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset View
              </button>
            </div>
          </div>

          {/* Qualification & Licensing Advisory */}
          {activePlan.regulatedFieldNotice && (
            <div className="px-6 lg:px-8 py-4 bg-[#F7F5FF] border-b border-[#E4E2F0] flex items-start gap-3">
              <ShieldAlert className="w-4 h-4 text-[#6D28D9] mt-0.5 shrink-0" />
              <div className="text-xs sm:text-sm text-[#2A1F4D] leading-relaxed">
                <span className="font-semibold">Qualification & Eligibility Advisory: </span>
                {activePlan.regulatedFieldNotice}
              </div>
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="px-6 pt-4 border-b border-[#EFEDF7] overflow-x-auto no-print">
            <div className="flex items-center gap-6 text-sm">
              {(
                [
                  ['paths', `Career Paths (${activePlan.careerPaths.length})`],
                  ['roadmap', 'Learning Roadmap'],
                  ['education', 'Higher Education'],
                  ['videos', `YouTube & Resources (${activePlan.youtubeVideos.length})`],
                  ['market', 'Market Insights & Next Steps'],
                ] as Array<[CareerTab, string]>
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`pb-3 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tabKey
                      ? 'border-[#6D28D9] text-[#6D28D9]'
                      : 'border-transparent text-[#544F6B] hover:text-[#141124]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Active Tab Body */}
          <div className="p-6 lg:p-8">
            {activeTab === 'paths' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
                  <p className="text-xs text-[#6B6584]">
                    Filter career opportunities by alignment with your current degree.
                  </p>
                  <div className="flex items-center gap-1 p-1 bg-[#F3F0FF] rounded-lg self-start">
                    {(['All', 'Primary Alignment', 'Interdisciplinary', 'Career Pivot'] as const).map(
                      (fit) => (
                        <button
                          key={fit}
                          type="button"
                          onClick={() => setFitFilter(fit)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            fitFilter === fit
                              ? 'bg-[#141124] text-[#D9F99D]'
                              : 'text-[#544F6B] hover:text-[#141124]'
                          }`}
                        >
                          {fit}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {filteredPaths.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    No career paths in this category. Select "All" to view every recommendation.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredPaths.map((path, idx) => (
                      <div key={idx} className="py-6 first:pt-0 last:pb-0 space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                              <span
                                className={`font-medium ${
                                  path.fitType === 'Primary Alignment'
                                    ? 'text-green-700'
                                    : path.fitType === 'Interdisciplinary'
                                      ? 'text-[#6D28D9]'
                                      : 'text-amber-700'
                                }`}
                              >
                                {path.fitType}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{path.demandOutlook}</span>
                            </div>
                            <h3 className="text-lg font-semibold text-[#141124]">{path.title}</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onAskMentor(
                                `Give me a practical 90-day preparation strategy to pursue "${path.title}" given my background in ${activePlan.input.education} (${activePlan.input.specialization}).`
                              )
                            }
                            className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] whitespace-nowrap cursor-pointer no-print"
                          >
                            Ask Mentor about this path →
                          </button>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed">{path.matchReason}</p>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-sm">
                          <div>
                            <p className="text-xs font-medium text-slate-500 mb-1">
                              Required Qualifications & Licensing
                            </p>
                            <p className="text-slate-800">{path.requiredQualifications}</p>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-500 mb-1">
                              Typical Entry Path
                            </p>
                            <p className="text-slate-800">{path.typicalEntryPath}</p>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-500 mb-1">
                              Additional Training / Transition
                            </p>
                            <p className="text-slate-800">
                              {path.transitionRequirements || 'Directly accessible with core degree'}
                            </p>
                          </div>
                        </div>

                        {path.keyResponsibilities.length > 0 && (
                          <div className="pt-2">
                            <p className="text-xs font-medium text-slate-500 mb-1.5">
                              Core Responsibilities
                            </p>
                            <p className="text-sm text-slate-600">
                              {path.keyResponsibilities.join(' · ')}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'roadmap' && (
              <div className="divide-y divide-slate-100">
                {activePlan.skillRoadmap.map((stage, idx) => (
                  <div key={idx} className="py-6 first:pt-0 last:pb-0 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#6D28D9]">
                          0{idx + 1}. {stage.stage} Stage
                        </p>
                        <h3 className="text-lg font-semibold text-slate-900 mt-0.5">
                          {stage.focus}
                        </h3>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {stage.timeframe}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 mb-1.5">
                          Skills to Master
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {stage.skillsToBuild.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-500 mb-1.5">
                          Courses & Subjects
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {stage.recommendedCourses.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-500 mb-1.5">
                          Certifications & Exams
                        </p>
                        {stage.certifications.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-1 text-slate-700">
                            {stage.certifications.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-400">Focus on foundational skills first</p>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-500 mb-1.5">
                          Practical Projects
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {stage.practicalProjects.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-50 rounded-lg text-sm text-slate-800">
                      <span className="font-semibold text-slate-900">Stage Milestone: </span>
                      {stage.milestone}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'education' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">Program / Credential</th>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4">Career Relevance</th>
                      <th className="py-2.5 pl-4">Eligibility & Exam Requirements</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {activePlan.higherEducation.map((edu, idx) => (
                      <tr key={idx}>
                        <td className="py-4 pr-4 font-semibold text-slate-900">{edu.program}</td>
                        <td className="py-4 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {edu.type}
                        </td>
                        <td className="py-4 px-4 text-slate-700">{edu.relevance}</td>
                        <td className="py-4 pl-4 text-slate-700">{edu.eligibilityRequirements}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'videos' && (
              <div className="space-y-8">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Field-Specific YouTube Learning Videos
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Retrieved via live search grounding specifically for {activePlan.detectedDomain}{' '}
                      and {activePlan.input.specialization}. No fabricated links.
                    </p>
                  </div>

                  {activePlan.youtubeVideos.length === 0 ? (
                    <div className="p-6 bg-slate-50 rounded-lg text-sm text-slate-600">
                      No direct YouTube results were returned for this query. Try regenerating or
                      ask the AI Career Mentor for specific lectures in{' '}
                      {activePlan.input.specialization}.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {activePlan.youtubeVideos.map((video, idx) => {
                        const safeHref = isSafeExternalUrl(video.url) ? video.url : '#';
                        return (
                          <div
                            key={idx}
                            className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                <span>{video.channel}</span>
                                <span aria-hidden="true">·</span>
                                <span>{video.matchedTopic}</span>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#6D28D9] font-medium">{video.linkType}</span>
                              </div>
                              <h4 className="text-sm font-semibold text-[#141124]">
                                {video.title}
                              </h4>
                              <p className="text-sm text-[#544F6B]">{video.reason}</p>
                            </div>
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141124] bg-white border border-[#D4D0E5] hover:bg-[#F3F0FF] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start"
                            >
                              <PlayCircle className="w-4 h-4 text-[#E11D48]" />
                              Watch on YouTube
                              <ExternalLink className="w-3 h-3 text-[#8B85A3]" />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {activePlan.verifiedResources.length > 0 && (
                  <div className="pt-6 border-t border-[#EFEDF7] space-y-3">
                    <h3 className="text-base font-semibold text-[#141124]">
                      Verified Web & Course References
                    </h3>
                    <ul className="divide-y divide-[#EFEDF7] text-sm">
                      {activePlan.verifiedResources.map((res, idx) => {
                        if (!isSafeExternalUrl(res.url)) return null;
                        return (
                          <li
                            key={idx}
                            className="py-2.5 flex items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <a
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-[#6D28D9] hover:underline truncate block"
                              >
                                {res.title}
                              </a>
                              <span className="text-xs text-[#6B6584]">{res.domain}</span>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[#8B85A3] shrink-0" />
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'market' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div className="space-y-5">
                  <h3 className="text-base font-semibold text-slate-900">
                    Field & Job Market Insights
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {activePlan.marketInsights.map((insight, idx) => (
                      <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-2">
                        <h4 className="text-sm font-semibold text-slate-900">{insight.topic}</h4>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {insight.observation}
                        </p>
                        {insight.inDemandSkills.length > 0 && (
                          <p className="text-xs text-slate-500">
                            <span className="font-medium text-slate-700">In-demand skills: </span>
                            {insight.inDemandSkills.join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-5">
                  <h3 className="text-base font-semibold text-slate-900">
                    Immediate Actionable Next Steps
                  </h3>
                  <ol className="space-y-3 text-sm text-slate-700 list-decimal pl-5">
                    {activePlan.actionableNextSteps.map((step, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}
          </div>

          {/* Accuracy Disclaimer Footer */}
          <div className="px-6 lg:px-8 py-4 bg-slate-50 border-t border-slate-100 rounded-b-xl text-xs text-slate-500 leading-relaxed">
            {activePlan.accuracyDisclaimer}
          </div>
        </section>
      )}
    </div>
  );
}
