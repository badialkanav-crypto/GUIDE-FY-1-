import {
  Compass,
  FileText,
  LayoutDashboard,
  Menu,
  MessageSquare,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CareerChatView } from './components/CareerChatView';
import { CareerGuidanceView } from './components/CareerGuidanceView';
import { DashboardView } from './components/DashboardView';
import { ResumeAnalyzerView } from './components/ResumeAnalyzerView';
import type {
  CareerGuidanceResult,
  ChatMessage,
  ResumeAnalysisResult,
  WorkspaceView,
} from './types/guidefy';
import {
  loadCareerHistory,
  loadChatHistory,
  loadResumeHistory,
  saveCareerHistory,
  saveChatHistory,
  saveResumeHistory,
} from './utils/storage';

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  breadcrumb: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Overview', breadcrumb: 'Workspace / Overview', icon: LayoutDashboard },
  { id: 'resume', label: 'Resume Analyzer', breadcrumb: 'Workspace / AI Resume Analyzer', icon: FileText },
  { id: 'career', label: 'Career Guidance', breadcrumb: 'Workspace / Universal Career Guidance', icon: Compass },
  { id: 'chat', label: 'Career Mentor', breadcrumb: 'Workspace / AI Career Mentor', icon: MessageSquare },
];

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [resumeHistory, setResumeHistory] = useState<ResumeAnalysisResult[]>(() =>
    loadResumeHistory()
  );
  const [careerHistory, setCareerHistory] = useState<CareerGuidanceResult[]>(() =>
    loadCareerHistory()
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => loadChatHistory());

  const [activeResume, setActiveResume] = useState<ResumeAnalysisResult | null>(
    () => loadResumeHistory()[0] ?? null
  );
  const [activeCareer, setActiveCareer] = useState<CareerGuidanceResult | null>(
    () => loadCareerHistory()[0] ?? null
  );
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);

  useEffect(() => {
    saveResumeHistory(resumeHistory);
  }, [resumeHistory]);

  useEffect(() => {
    saveCareerHistory(careerHistory);
  }, [careerHistory]);

  useEffect(() => {
    saveChatHistory(chatMessages);
  }, [chatMessages]);

  const handleNavigate = (view: WorkspaceView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeAnalysisComplete = (result: ResumeAnalysisResult) => {
    setActiveResume(result);
    setResumeHistory((prev) => [result, ...prev.filter((r) => r.id !== result.id)]);
  };

  const handleDeleteResume = (id: string) => {
    setResumeHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (activeResume?.id === id) {
        setActiveResume(next[0] ?? null);
      }
      return next;
    });
  };

  const handleCareerGuidanceGenerated = (plan: CareerGuidanceResult) => {
    setActiveCareer(plan);
    setCareerHistory((prev) => [plan, ...prev.filter((c) => c.id !== plan.id)]);
  };

  const handleDeleteCareer = (id: string) => {
    setCareerHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (activeCareer?.id === id) {
        setActiveCareer(next[0] ?? null);
      }
      return next;
    });
  };

  const handleAskMentor = (prompt: string) => {
    setPendingChatPrompt(prompt);
    handleNavigate('chat');
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  const topAction =
    activeView === 'resume'
      ? { label: 'Explore Career Paths', target: 'career' as WorkspaceView }
      : { label: 'Analyze Resume', target: 'resume' as WorkspaceView };

  return (
    <div className="min-h-screen flex bg-[#F7F6FB] text-[#141124]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-[#E4E2F0] z-30">
        <div className="h-16 px-6 flex items-center border-b border-[#EFEDF7]">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="text-lg font-bold tracking-tight text-[#141124] whitespace-nowrap cursor-pointer"
          >
            GUIDE-FY
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1.5" aria-label="Primary Workspace Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#141124] text-[#D9F99D]'
                    : 'text-[#544F6B] hover:bg-[#F3F0FF] hover:text-[#141124]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-5 border-t border-[#EFEDF7] text-xs text-[#6B6584] space-y-1">
          <p className="font-semibold text-[#141124]">Universal Career Platform</p>
          <p>Analyze. Improve. Explore. Achieve.</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-[#E4E2F0] flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#EFEDF7]">
              <span className="text-lg font-bold tracking-tight text-[#141124]">GUIDE-FY</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-[#544F6B] hover:text-[#141124] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#141124] text-[#D9F99D]'
                        : 'text-[#544F6B] hover:bg-[#F3F0FF] hover:text-[#141124]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Clean SaaS Top Bar: Breadcrumb left, 1 primary action right */}
        <header className="h-16 bg-white/95 backdrop-blur-xs border-b border-[#E4E2F0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#544F6B] hover:text-[#141124] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-[#544F6B] truncate">
              {currentNav.breadcrumb}
            </span>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate(topAction.target)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#6D28D9] hover:bg-[#5B21B6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {topAction.label}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {activeView === 'dashboard' && (
            <DashboardView
              resumeHistory={resumeHistory}
              careerHistory={careerHistory}
              onNavigate={handleNavigate}
              onSelectResume={(item) => {
                setActiveResume(item);
                handleNavigate('resume');
              }}
              onDeleteResume={handleDeleteResume}
              onSelectCareer={(plan) => {
                setActiveCareer(plan);
                handleNavigate('career');
              }}
              onDeleteCareer={handleDeleteCareer}
            />
          )}

          {activeView === 'resume' && (
            <ResumeAnalyzerView
              activeReport={activeResume}
              onAnalysisComplete={handleResumeAnalysisComplete}
              onClearActive={() => setActiveResume(null)}
              onAskMentor={handleAskMentor}
            />
          )}

          {activeView === 'career' && (
            <CareerGuidanceView
              activePlan={activeCareer}
              onGuidanceGenerated={handleCareerGuidanceGenerated}
              onClearActive={() => setActiveCareer(null)}
              onAskMentor={handleAskMentor}
            />
          )}

          {activeView === 'chat' && (
            <CareerChatView
              messages={chatMessages}
              latestResume={resumeHistory[0] ?? null}
              latestCareer={careerHistory[0] ?? null}
              pendingPrompt={pendingChatPrompt}
              onConsumePendingPrompt={() => setPendingChatPrompt(null)}
              onUpdateMessages={setChatMessages}
            />
          )}
        </main>
      </div>
    </div>
  );
}
