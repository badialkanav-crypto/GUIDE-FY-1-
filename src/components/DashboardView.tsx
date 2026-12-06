import { ArrowRight, Compass, FileText, MessageSquare, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  CareerGuidanceResult,
  ResumeAnalysisResult,
  WorkspaceView,
} from '../types/guidefy';
import { formatShortDate } from '../utils/storage';

interface DashboardViewProps {
  resumeHistory: ResumeAnalysisResult[];
  careerHistory: CareerGuidanceResult[];
  onNavigate: (view: WorkspaceView) => void;
  onSelectResume: (item: ResumeAnalysisResult) => void;
  onDeleteResume: (id: string) => void;
  onSelectCareer: (item: CareerGuidanceResult) => void;
  onDeleteCareer: (id: string) => void;
}

export function DashboardView({
  resumeHistory,
  careerHistory,
  onNavigate,
  onSelectResume,
  onDeleteResume,
  onSelectCareer,
  onDeleteCareer,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'resumes' | 'careers'>('all');

  const latestResume = resumeHistory[0] ?? null;
  const latestCareer = careerHistory[0] ?? null;

  const averageResumeScore = useMemo(() => {
    if (resumeHistory.length === 0) return null;
    const sum = resumeHistory.reduce((acc, item) => acc + item.overallScore, 0);
    return (sum / resumeHistory.length).toFixed(1);
  }, [resumeHistory]);

  const filteredResumes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return resumeHistory;
    return resumeHistory.filter(
      (r) =>
        r.fileName.toLowerCase().includes(q) ||
        r.candidateName.toLowerCase().includes(q) ||
        r.detectedField.toLowerCase().includes(q) ||
        r.industryComparison.benchmarkRole.toLowerCase().includes(q)
    );
  }, [resumeHistory, searchQuery]);

  const filteredCareers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return careerHistory;
    return careerHistory.filter(
      (c) =>
        c.input.fullName.toLowerCase().includes(q) ||
        c.detectedDomain.toLowerCase().includes(q) ||
        c.input.specialization.toLowerCase().includes(q) ||
        c.careerPaths.some((p) => p.title.toLowerCase().includes(q))
    );
  }, [careerHistory, searchQuery]);

  return (
    <div className="space-y-8">
      {/* Hero Banner — bold Gen Z obsidian-plum surface with acid-lime accent */}
      <section className="bg-[#141124] text-white border border-[#262140] rounded-xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-sm font-semibold text-[#D9F99D]">
              Analyze. Improve. Explore. Achieve.
            </p>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
              Your skills, your future, our guidance.
            </h1>
            <p className="text-sm lg:text-[15px] text-[#C8C3DC] leading-relaxed">
              Evaluate resumes across PDF, Word, and image formats for ATS readiness and industry
              alignment, or generate a universal career roadmap with verified YouTube learning
              resources across any academic stream or profession.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('resume')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#141124] bg-[#D9F99D] hover:bg-[#BEF264] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Analyze Resume
            </button>
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#231E3D] border border-[#3B3363] hover:bg-[#2F2852] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              Explore Career Paths
            </button>
          </div>
        </div>

        {/* 4-column metric strip separated by subtle hairline */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-8 pt-6 border-t border-[#262140]">
          <div>
            <p className="text-xs font-medium text-[#A8A2C2]">Latest Resume Score</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#D9F99D]">
              {latestResume ? `${latestResume.overallScore.toFixed(1)} / 10` : '—'}
            </p>
            <p className="mt-0.5 text-xs text-[#A8A2C2] truncate">
              {latestResume ? latestResume.fileName : 'No resume analyzed yet'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#A8A2C2]">Latest ATS Readiness</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-white">
              {latestResume ? `${latestResume.atsCompatibility.score}%` : '—'}
            </p>
            <p className="mt-0.5 text-xs text-[#A8A2C2]">
              {latestResume ? latestResume.atsCompatibility.status : 'Upload a resume to audit'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#A8A2C2]">Saved Evaluations</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-white">
              {resumeHistory.length}
            </p>
            <p className="mt-0.5 text-xs text-[#A8A2C2]">
              {averageResumeScore ? `Avg. ${averageResumeScore} / 10` : 'History saves locally'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#A8A2C2]">Career Roadmaps</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-white">
              {careerHistory.length}
            </p>
            <p className="mt-0.5 text-xs text-[#A8A2C2] truncate">
              {latestCareer ? latestCareer.detectedDomain : 'All academic fields supported'}
            </p>
          </div>
        </div>
      </section>

      {/* Core Modules Strip — flat single elevation, direct actions */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E4E2F0] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#6D28D9]">01. Evaluation & ATS</p>
            <h2 className="text-lg font-semibold text-[#141124]">AI Resume Analyzer</h2>
            <p className="text-sm text-[#544F6B] leading-relaxed">
              Upload PDF, DOC, DOCX, JPG, or PNG resumes to receive a 10-point score, ATS check,
              industry comparison, skill gaps, and a downloadable report.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('resume')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D28D9] hover:text-[#5B21B6] transition-colors w-fit cursor-pointer"
          >
            Open Resume Analyzer
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white border border-[#E4E2F0] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#6D28D9]">02. Universal Pathways</p>
            <h2 className="text-lg font-semibold text-[#141124]">AI Career Guidance</h2>
            <p className="text-sm text-[#544F6B] leading-relaxed">
              Enter any educational stream—from Engineering and Medicine to Law, Commerce, Arts, or
              Design—for career paths, higher education, and verified YouTube videos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('career')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D28D9] hover:text-[#5B21B6] transition-colors w-fit cursor-pointer"
          >
            Start Career Assessment
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white border border-[#E4E2F0] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#6D28D9]">03. Interactive Advisory</p>
            <h2 className="text-lg font-semibold text-[#141124]">AI Career Mentor</h2>
            <p className="text-sm text-[#544F6B] leading-relaxed">
              Ask follow-up questions about interview strategy, licensing exams, postgraduate
              eligibility, or rewriting weak resume bullet points.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D28D9] hover:text-[#5B21B6] transition-colors w-fit cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            Ask Career Mentor
          </button>
        </div>
      </section>

      {/* Analysis History & Saved Career Recommendations */}
      <section className="bg-white border border-[#E4E2F0] rounded-xl">
        <div className="p-6 border-b border-[#EFEDF7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#141124]">Analysis & Guidance History</h2>
            <p className="text-xs text-[#6B6584] mt-0.5">
              Reopen past resume audits or personalized career plans stored in your browser.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8B85A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by role, file, or field..."
                aria-label="Filter saved analyses"
                className="pl-9 pr-3 py-1.5 text-sm bg-[#F7F6FB] border border-[#E4E2F0] rounded-lg text-[#141124] placeholder:text-[#8B85A3] focus:outline-none focus:bg-white focus:border-[#6D28D9] transition-colors w-56"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F3F0FF] rounded-lg">
              {(['all', 'resumes', 'careers'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setHistoryFilter(tab)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    historyFilter === tab
                      ? 'bg-[#141124] text-[#D9F99D]'
                      : 'text-[#544F6B] hover:text-[#141124]'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'resumes' ? 'Resumes' : 'Career Plans'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {resumeHistory.length === 0 && careerHistory.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">No saved analyses yet</p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Upload your first resume or complete the universal career guidance profile. Every
              evaluation is saved automatically so you can track improvement over time.
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#6D28D9] hover:bg-[#5B21B6] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Upload First Resume
              </button>
              <button
                type="button"
                onClick={() => onNavigate('career')}
                className="px-4 py-2 text-xs font-medium text-[#141124] bg-white border border-[#D4D0E5] hover:bg-[#F7F6FB] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Create Career Plan
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#EFEDF7]">
            {(historyFilter === 'all' || historyFilter === 'resumes') &&
              filteredResumes.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EFEDF7] text-xs font-medium text-[#6B6584]">
                        <th className="py-3 px-6">Resume Evaluation</th>
                        <th className="py-3 px-4">Field / Benchmark</th>
                        <th className="py-3 px-4 text-right">Score</th>
                        <th className="py-3 px-4 text-right">ATS</th>
                        <th className="py-3 px-4 text-right">Date</th>
                        <th className="py-3 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEDF7] text-sm">
                      {filteredResumes.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-[#F7F6FB] transition-colors"
                        >
                          <td className="py-3.5 px-6">
                            <button
                              type="button"
                              onClick={() => onSelectResume(item)}
                              className="text-left group cursor-pointer"
                            >
                              <div className="font-medium text-[#141124] group-hover:text-[#6D28D9] transition-colors">
                                {item.candidateName}
                              </div>
                              <div className="text-xs text-[#6B6584]">
                                {item.fileName} · {item.experienceLevel}
                              </div>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">
                            <div>{item.detectedField}</div>
                            <div className="text-xs text-slate-400">
                              vs. {item.industryComparison.benchmarkRole}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                            {item.overallScore.toFixed(1)} / 10
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                            <span
                              className={
                                item.atsCompatibility.score >= 75
                                  ? 'text-green-700'
                                  : item.atsCompatibility.score >= 50
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }
                            >
                              {item.atsCompatibility.score}%
                            </span>
                            <span className="block text-[11px] font-sans text-slate-500">
                              {item.atsCompatibility.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            {formatShortDate(item.createdAt)}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onSelectResume(item)}
                              className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] mr-3 cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteResume(item.id)}
                              aria-label={`Delete resume analysis for ${item.candidateName}`}
                              className="text-[#8B85A3] hover:text-[#E11D48] transition-colors align-middle cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            {(historyFilter === 'all' || historyFilter === 'careers') &&
              filteredCareers.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EFEDF7] text-xs font-medium text-[#6B6584]">
                        <th className="py-3 px-6">Career Guidance Plan</th>
                        <th className="py-3 px-4">Domain & Specialization</th>
                        <th className="py-3 px-4 text-right">Paths</th>
                        <th className="py-3 px-4 text-right">Videos</th>
                        <th className="py-3 px-4 text-right">Date</th>
                        <th className="py-3 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEDF7] text-sm">
                      {filteredCareers.map((plan) => (
                        <tr
                          key={plan.id}
                          className="hover:bg-[#F7F6FB] transition-colors"
                        >
                          <td className="py-3.5 px-6">
                            <button
                              type="button"
                              onClick={() => onSelectCareer(plan)}
                              className="text-left group cursor-pointer"
                            >
                              <div className="font-medium text-[#141124] group-hover:text-[#6D28D9] transition-colors">
                                {plan.input.fullName}
                              </div>
                              <div className="text-xs text-[#6B6584] truncate max-w-xs">
                                {plan.input.education}
                              </div>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-[#544F6B]">
                            <div>{plan.detectedDomain}</div>
                            <div className="text-xs text-[#8B85A3]">
                              {plan.input.specialization}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#141124]">
                            {plan.careerPaths.length}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#141124]">
                            {plan.youtubeVideos.length}
                          </td>
                          <td className="py-3.5 px-4 text-right text-xs font-mono tabular-nums text-[#6B6584] whitespace-nowrap">
                            {formatShortDate(plan.createdAt)}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onSelectCareer(plan)}
                              className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] mr-3 cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCareer(plan.id)}
                              aria-label={`Delete career plan for ${plan.input.fullName}`}
                              className="text-[#8B85A3] hover:text-[#E11D48] transition-colors align-middle cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            {((historyFilter === 'resumes' && filteredResumes.length === 0) ||
              (historyFilter === 'careers' && filteredCareers.length === 0) ||
              (historyFilter === 'all' &&
                filteredResumes.length === 0 &&
                filteredCareers.length === 0)) && (
              <div className="p-8 text-center text-sm text-slate-500">
                No saved records match "{searchQuery}".
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
