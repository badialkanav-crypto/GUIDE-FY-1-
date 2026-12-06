import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  RotateCcw,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import type { ResumeAnalysisResult } from '../types/guidefy';
import { apiAnalyzeResume, type BufferedUploadFile } from '../utils/api';
import {
  buildResumeMarkdownReport,
  formatShortDate,
  triggerTextDownload,
} from '../utils/storage';

interface ResumeAnalyzerViewProps {
  activeReport: ResumeAnalysisResult | null;
  onAnalysisComplete: (result: ResumeAnalysisResult) => void;
  onClearActive: () => void;
  onAskMentor: (prompt: string) => void;
}

type ResultTab =
  | 'overview'
  | 'ats'
  | 'improvements'
  | 'skills'
  | 'jobs'
  | 'extracted';

const SAMPLE_RESUME_TEXT = `PRIYA NAIR
priya.nair@email.com | +91-98765-43210 | Bengaluru, India | linkedin.com/in/priyanair

EDUCATION
Bachelor of Technology in Electronics & Communication Engineering
Visvesvaraya Technological University (2021 – 2025) | CGPA: 8.3 / 10

PROJECTS
Smart Irrigation & Soil Moisture Monitoring System
- Built an IoT prototype using ESP32, soil moisture sensors, and MQTT telemetry.
- Reduced manual watering intervals by 32% during a 4-week campus trial.

Campus Placement Portal (Web Application)
- Developed student registration and scheduling pages using React, Node.js, and SQL.

INTERNSHIP
Embedded Systems Intern — Kaveri Automation Labs (Jun 2024 – Aug 2024)
- Assisted senior engineers with PCB testing, firmware debugging in C, and test logs.

SKILLS
C, C++, Python, Embedded C, MATLAB, SQL, React, Git, Technical Documentation, Team Coordination

CERTIFICATIONS
- NPTEL Introduction to Internet of Things (Elite Certificate)
- Coursera Python for Everybody

ACHIEVEMENTS
- 2nd Place, National Smart Hardware Hackathon 2024`;

const ACCEPTED_MIME_STRING =
  '.pdf,.doc,.docx,.jpg,.jpeg,.png,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,text/plain';

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] || '' : result;
      if (!base64) {
        reject(new Error('Could not read file contents. Please re-select the file.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => {
      reject(
        new Error(
          'Unable to read this file from your device. If it is open in Word or cloud storage, save a local copy and select it again.'
        )
      );
    };
    reader.readAsDataURL(file);
  });
}

export function ResumeAnalyzerView({
  activeReport,
  onAnalysisComplete,
  onClearActive,
  onAskMentor,
}: ResumeAnalyzerViewProps) {
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [selectedFile, setSelectedFile] = useState<BufferedUploadFile | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>('overview');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelect = async (file: File | null) => {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError('File exceeds the 10 MB size limit. Please upload a smaller file.');
      return;
    }
    const allowedExt = /\.(pdf|doc|docx|jpg|jpeg|png|txt)$/i;
    if (!allowedExt.test(file.name)) {
      setError('Unsupported file format. Please select PDF, DOC, DOCX, JPG, JPEG, PNG, or TXT.');
      return;
    }

    setIsReadingFile(true);
    try {
      const base64 = await readFileAsBase64(file);
      setSelectedFile({
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        base64,
      });
    } catch (readErr) {
      setSelectedFile(null);
      setError(readErr instanceof Error ? readErr.message : 'Unable to read the selected file.');
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    void handleFileSelect(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (inputMode === 'upload' && !selectedFile) {
      setError('Please select a resume file (PDF, DOC, DOCX, JPG, JPEG, or PNG) to analyze.');
      return;
    }
    if (inputMode === 'paste' && pastedText.trim().length < 40) {
      setError('Please paste at least 40 characters of resume text.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await apiAnalyzeResume({
        bufferedFile: inputMode === 'upload' ? selectedFile : null,
        resumeText: inputMode === 'paste' ? pastedText : undefined,
        targetRole: targetRole.trim() || undefined,
      });
      setActiveTab('overview');
      onAnalysisComplete(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze resume right now.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadReport = () => {
    if (!activeReport) return;
    const markdown = buildResumeMarkdownReport(activeReport);
    const safeSlug = activeReport.candidateName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    triggerTextDownload(`guidefy-resume-report-${safeSlug || 'candidate'}.md`, markdown);
  };

  const handleLoadSample = () => {
    setInputMode('paste');
    setPastedText(SAMPLE_RESUME_TEXT);
    setTargetRole('Embedded Systems Engineer');
    setError(null);
  };

  const scoreBarColor = (val: number) => {
    if (val >= 7.5) return 'bg-[#6D28D9]';
    if (val >= 5.5) return 'bg-amber-500';
    return 'bg-[#E11D48]';
  };

  return (
    <div className="space-y-8">
      {/* Input Panel (hidden when printing report) */}
      <section className="bg-white border border-[#E4E2F0] rounded-xl p-6 lg:p-8 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#EFEDF7]">
          <div>
            <h1 className="text-xl lg:text-2xl font-bold text-[#141124]">AI Resume Analyzer</h1>
            <p className="text-sm text-[#544F6B] mt-1">
              Supports PDF, DOC, DOCX, JPG, JPEG, and PNG resumes with automatic extraction, ATS
              checks, skill gap analysis, and industry benchmarking.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F3F0FF] rounded-lg self-start shrink-0">
            <button
              type="button"
              onClick={() => {
                setInputMode('upload');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                inputMode === 'upload'
                  ? 'bg-[#141124] text-[#D9F99D]'
                  : 'text-[#544F6B] hover:text-[#141124]'
              }`}
            >
              Upload File
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('paste');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                inputMode === 'paste'
                  ? 'bg-[#141124] text-[#D9F99D]'
                  : 'text-[#544F6B] hover:text-[#141124]'
              }`}
            >
              Paste Text
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {inputMode === 'upload' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border border-dashed rounded-xl p-8 text-center transition-colors ${
                isDragging
                  ? 'border-[#6D28D9] bg-[#F3F0FF]/70'
                  : 'border-[#CFCBE3] bg-[#F7F6FB] hover:border-[#6D28D9]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_MIME_STRING}
                onChange={(e) => {
                  const picked = e.target.files?.[0] ?? null;
                  void handleFileSelect(picked);
                }}
                className="hidden"
                aria-label="Upload resume file"
              />

              {selectedFile ? (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <div className="flex items-center gap-3 text-left">
                    <FileText className="w-8 h-8 text-[#6D28D9] shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[#141124] break-all">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-[#6B6584] font-mono tabular-nums">
                        {(selectedFile.size / 1024).toFixed(1)} KB · Ready for analysis
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs font-medium text-[#141124] bg-white border border-[#D4D0E5] hover:bg-[#F7F6FB] rounded-lg cursor-pointer"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      aria-label="Remove selected file"
                      className="p-1.5 text-[#6B6584] hover:text-[#E11D48] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <Upload className="w-7 h-7 text-[#6D28D9] mx-auto" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#141124]">
                      Drag and drop your resume here, or browse your device
                    </p>
                    <p className="text-xs text-[#6B6584]">
                      PDF · DOC · DOCX · JPG · JPEG · PNG · TXT (up to 10 MB)
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 text-xs font-medium text-[#141124] bg-white border border-[#D4D0E5] hover:bg-[#F3F0FF] rounded-lg transition-colors cursor-pointer"
                    >
                      Select Resume File
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSample}
                      className="px-3 py-2 text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] transition-colors cursor-pointer"
                    >
                      Try with Sample Resume
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="resume-paste" className="text-xs font-medium text-[#3C3752]">
                  Resume Content
                </label>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] cursor-pointer"
                >
                  Load Sample Resume
                </button>
              </div>
              <textarea
                id="resume-paste"
                rows={8}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your complete resume text here (education, skills, projects, experience, certifications)..."
                className="w-full px-3.5 py-2.5 text-sm text-[#141124] bg-[#F7F6FB] border border-[#E4E2F0] rounded-lg focus:outline-none focus:bg-white focus:border-[#6D28D9] transition-colors resize-y"
              />
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4">
            <div className="flex-1 space-y-1.5">
              <label htmlFor="target-role" className="text-xs font-medium text-[#3C3752]">
                Target Job Role for Industry Comparison (Optional)
              </label>
              <input
                id="target-role"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g., Clinical Research Associate, Corporate Lawyer, Financial Analyst, Frontend Engineer..."
                className="w-full px-3.5 py-2 text-sm text-[#141124] bg-white border border-[#E4E2F0] rounded-lg focus:outline-none focus:border-[#6D28D9] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || isReadingFile}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#6D28D9] hover:bg-[#5B21B6] disabled:bg-[#A8A2C2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isReadingFile
                ? 'Reading File...'
                : isLoading
                  ? 'Analyzing Resume...'
                  : 'Run AI Analysis'}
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
            <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
            <div className="h-4 w-80 bg-slate-100 rounded animate-pulse" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-slate-100">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-24 bg-slate-100 rounded animate-pulse" />
                <div className="h-7 w-20 bg-slate-200 rounded animate-pulse" />
              </div>
            ))}
          </div>
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
            <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
            <div className="h-4 w-2/3 bg-slate-100 rounded animate-pulse" />
          </div>
        </section>
      )}

      {/* Full Structured Evaluation Output */}
      {activeReport && !isLoading && (
        <section className="bg-white border border-slate-200 rounded-xl">
          {/* Report Header */}
          <div className="p-6 lg:p-8 border-b border-slate-100 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{activeReport.detectedField}</span>
                <span aria-hidden="true">·</span>
                <span>{activeReport.experienceLevel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatShortDate(activeReport.createdAt)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeReport.fileName}</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                {activeReport.candidateName}
              </h2>
              <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                {activeReport.executiveSummary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
              <button
                type="button"
                onClick={handleDownloadReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#D9F99D] bg-[#141124] hover:bg-[#231E3D] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Report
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
                Clear View
              </button>
            </div>
          </div>

          {/* Core KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFEDF7] border-b border-[#EFEDF7]">
            <div className="p-6">
              <p className="text-xs font-medium text-[#6B6584]">Overall Resume Score</p>
              <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#6D28D9]">
                {activeReport.overallScore.toFixed(1)}
                <span className="text-base font-normal text-[#8B85A3]"> / 10</span>
              </p>
              <p className="mt-1 text-xs text-[#6B6584]">
                {activeReport.overallScore >= 8
                  ? 'Strong competitive resume'
                  : activeReport.overallScore >= 6
                    ? 'Solid baseline with clear upside'
                    : 'Needs structural and content updates'}
              </p>
            </div>

            <div className="p-6">
              <p className="text-xs font-medium text-[#6B6584]">ATS Compatibility</p>
              <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#141124]">
                {activeReport.atsCompatibility.score}%
              </p>
              <p
                className={`mt-1 text-xs font-medium ${
                  activeReport.atsCompatibility.status === 'Strong'
                    ? 'text-green-700'
                    : activeReport.atsCompatibility.status === 'Moderate'
                      ? 'text-amber-700'
                      : 'text-[#E11D48]'
                }`}
              >
                Status: {activeReport.atsCompatibility.status}
              </p>
            </div>

            <div className="p-6">
              <p className="text-xs font-medium text-[#6B6584]">Industry Alignment</p>
              <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#141124]">
                {activeReport.industryComparison.alignmentScore}%
              </p>
              <p className="mt-1 text-xs text-[#6B6584] truncate">
                Benchmark: {activeReport.industryComparison.benchmarkRole}
              </p>
            </div>

            <div className="p-6">
              <p className="text-xs font-medium text-[#6B6584]">Actionable Fixes</p>
              <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#141124]">
                {activeReport.improvementSuggestions.length}
              </p>
              <p className="mt-1 text-xs text-[#6B6584]">
                {activeReport.skillGapAnalysis.missingCriticalSkills.length} priority skills to add
              </p>
            </div>
          </div>

          {/* Interactive Section Tabs */}
          <div className="px-6 pt-4 border-b border-[#EFEDF7] overflow-x-auto no-print">
            <div className="flex items-center gap-6 text-sm">
              {(
                [
                  ['overview', 'Score & Benchmark'],
                  ['ats', 'ATS Audit'],
                  ['improvements', 'Improvements'],
                  ['skills', 'Skill Gaps'],
                  ['jobs', 'Job Roles'],
                  ['extracted', 'Extracted Data'],
                ] as Array<[ResultTab, string]>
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

          {/* Tab Content */}
          <div className="p-6 lg:p-8">
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                {/* 5-Dimension Score Breakdown */}
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Evaluation Breakdown
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Weighted across formatting, content impact, skills, structure, and role fit.
                    </p>
                  </div>
                  <div className="space-y-4">
                    {(
                      [
                        ['Formatting & Visual Clarity', activeReport.scoreBreakdown.formatting],
                        ['Content & Impact Metrics', activeReport.scoreBreakdown.content],
                        ['Skills & Keyword Depth', activeReport.scoreBreakdown.skills],
                        ['Structure & Readability', activeReport.scoreBreakdown.structure],
                        ['Field & Role Relevance', activeReport.scoreBreakdown.relevance],
                      ] as Array<[string, number]>
                    ).map(([label, score]) => (
                      <div key={label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-700">{label}</span>
                          <span className="font-mono tabular-nums font-medium text-slate-900">
                            {score.toFixed(1)} / 10
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${scoreBarColor(score)}`}
                            style={{ width: `${Math.min(100, score * 10)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Industry Comparison */}
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Industry Expectation Comparison
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Compared against market standards for{' '}
                      <span className="font-medium text-slate-700">
                        {activeReport.industryComparison.benchmarkRole}
                      </span>
                      .
                    </p>
                  </div>

                  <div className="space-y-4 text-sm">
                    <div>
                      <p className="text-xs font-semibold text-green-700 mb-2">
                        Meets Industry Standards
                      </p>
                      <ul className="space-y-1.5 text-slate-700 list-disc pl-4">
                        {activeReport.industryComparison.matchesIndustryExpectations.map(
                          (item, idx) => (
                            <li key={idx}>{item}</li>
                          )
                        )}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-xs font-semibold text-amber-700 mb-2">
                        Gaps Against Industry Benchmark
                      </p>
                      <ul className="space-y-1.5 text-slate-700 list-disc pl-4">
                        {activeReport.industryComparison.gapsAgainstIndustry.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    {activeReport.industryComparison.competitiveDifferentiators.length > 0 && (
                      <div className="pt-3 border-t border-slate-100">
                        <p className="text-xs font-semibold text-slate-700 mb-2">
                          Standout Strengths
                        </p>
                        <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                          {activeReport.industryComparison.competitiveDifferentiators.map(
                            (item, idx) => (
                              <li key={idx}>{item}</li>
                            )
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'ats' && (
              <div className="space-y-8">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                        <th className="py-2.5 pr-4">ATS Criterion</th>
                        <th className="py-2.5 px-4">Result</th>
                        <th className="py-2.5 pl-4">Assessment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {activeReport.atsCompatibility.checks.map((check, idx) => (
                        <tr key={idx}>
                          <td className="py-3.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                            {check.criterion}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {check.passed ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-700">
                                <CheckCircle2 className="w-4 h-4" />
                                Pass
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                                <XCircle className="w-4 h-4" />
                                Needs Attention
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 pl-4 text-slate-600">{check.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {activeReport.atsCompatibility.recommendations.length > 0 && (
                  <div className="pt-6 border-t border-slate-100 space-y-3">
                    <h3 className="text-base font-semibold text-slate-900">
                      ATS Optimization Checklist
                    </h3>
                    <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                      {activeReport.atsCompatibility.recommendations.map((rec, idx) => (
                        <li key={idx}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'improvements' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Targeted Improvement Suggestions
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Concrete fixes prioritized by hiring impact, with example rewrites.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onAskMentor(
                        `Help me rewrite the highest-priority weak sections from my resume (${activeReport.fileName}) targeting ${activeReport.industryComparison.benchmarkRole}.`
                      )
                    }
                    className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] whitespace-nowrap cursor-pointer"
                  >
                    Workshop rewrites with AI Mentor →
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {activeReport.improvementSuggestions.map((item, idx) => (
                    <div key={idx} className="py-5 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900">{item.section}</span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span
                          className={`font-medium ${
                            item.priority === 'High'
                              ? 'text-red-700'
                              : item.priority === 'Medium'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {item.priority} Priority
                        </span>
                      </div>
                      <p className="text-sm text-slate-700">
                        <span className="font-medium text-slate-900">Issue: </span>
                        {item.issue}
                      </p>
                      <p className="text-sm text-slate-700">
                        <span className="font-medium text-slate-900">Recommended Action: </span>
                        {item.action}
                      </p>
                      {item.rewrittenExample && (
                        <div className="mt-2 p-3.5 bg-slate-50 rounded-lg text-sm text-slate-800">
                          <span className="block text-xs font-medium text-slate-500 mb-1">
                            Example Rewrite
                          </span>
                          {item.rewrittenExample}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'skills' && (
              <div className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 mb-2">
                      Demonstrated Strengths
                    </h3>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {activeReport.skillGapAnalysis.strongSkills.length > 0
                        ? activeReport.skillGapAnalysis.strongSkills.join(' · ')
                        : 'No core strengths clearly highlighted yet.'}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 mb-2">
                      Emerging Industry Skills to Watch
                    </h3>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {activeReport.skillGapAnalysis.emergingIndustrySkills.length > 0
                        ? activeReport.skillGapAnalysis.emergingIndustrySkills.join(' · ')
                        : 'No additional emerging skills noted.'}
                    </p>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 space-y-4">
                  <h3 className="text-base font-semibold text-slate-900">
                    Missing or Recommended Skills
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                          <th className="py-2.5 pr-4">Skill</th>
                          <th className="py-2.5 px-4">Why Employers Expect It</th>
                          <th className="py-2.5 pl-4">How to Build Proof</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {activeReport.skillGapAnalysis.missingCriticalSkills.map((gap, idx) => (
                          <tr key={idx}>
                            <td className="py-3.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                              {gap.skill}
                            </td>
                            <td className="py-3.5 px-4 text-slate-600">{gap.whyItMatters}</td>
                            <td className="py-3.5 pl-4 text-slate-700">{gap.learningTip}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'jobs' && (
              <div className="divide-y divide-slate-100">
                {activeReport.jobRecommendations.map((job, idx) => (
                  <div key={idx} className="py-5 first:pt-0 last:pb-0 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">{job.role}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Industries: {job.typicalIndustries.join(' · ')}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#6D28D9]">
                        {job.fitPercentage}% Fit
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-1">
                          Matching Strengths
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {job.matchingStrengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-1">
                          Recommended Upskilling
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {job.requiredUpskilling.map((u, i) => (
                            <li key={i}>{u}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'extracted' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm">
                {(
                  [
                    ['Education', activeReport.extractedProfile.education],
                    ['Technical & Domain Skills', activeReport.extractedProfile.technicalSkills],
                    ['Soft & Transferable Skills', activeReport.extractedProfile.softSkills],
                    ['Work Experience', activeReport.extractedProfile.workExperience],
                    ['Projects', activeReport.extractedProfile.projects],
                    ['Certifications', activeReport.extractedProfile.certifications],
                    ['Achievements & Honors', activeReport.extractedProfile.achievements],
                  ] as Array<[string, string[]]>
                ).map(([heading, items]) => (
                  <div key={heading} className="space-y-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {heading}{' '}
                      <span className="font-mono tabular-nums text-xs font-normal text-slate-400">
                        ({items.length})
                      </span>
                    </h3>
                    {items.length > 0 ? (
                      <ul className="list-disc pl-4 space-y-1 text-slate-700">
                        {items.map((entry, idx) => (
                          <li key={idx}>{entry}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-400">
                        Not detected in the submitted resume.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
