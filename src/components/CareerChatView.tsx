import { AlertCircle, ExternalLink, Send, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CareerGuidanceResult,
  ChatMessage,
  ResumeAnalysisResult,
} from '../types/guidefy';
import { apiSendChatMessage } from '../utils/api';
import { isSafeExternalUrl } from '../utils/storage';

interface CareerChatViewProps {
  messages: ChatMessage[];
  latestResume: ResumeAnalysisResult | null;
  latestCareer: CareerGuidanceResult | null;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onUpdateMessages: (next: ChatMessage[]) => void;
}

function renderFormattedText(text: string) {
  const paragraphs = text.split(/\n{2,}/);
  return paragraphs.map((block, blockIdx) => {
    const lines = block.split('\n').filter((l) => l.trim().length > 0);
    const isBulletList = lines.length > 0 && lines.every((l) => /^[-*•]\s+/.test(l.trim()));

    if (isBulletList) {
      return (
        <ul key={blockIdx} className="list-disc pl-5 space-y-1.5 my-2">
          {lines.map((line, lineIdx) => (
            <li key={lineIdx}>{renderInlineBold(line.trim().replace(/^[-*•]\s+/, ''))}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={blockIdx} className="my-2 first:mt-0 last:mb-0 leading-relaxed whitespace-pre-line">
        {renderInlineBold(block)}
      </p>
    );
  });
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function CareerChatView({
  messages,
  latestResume,
  latestCareer,
  pendingPrompt,
  onConsumePendingPrompt,
  onUpdateMessages,
}: CareerChatViewProps) {
  const [input, setInput] = useState('');
  const [useSessionContext, setUseSessionContext] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const contextSummary = useMemo(() => {
    if (!useSessionContext) return '';
    const chunks: string[] = [];
    if (latestResume) {
      chunks.push(
        `Latest Resume Analysis: Candidate ${latestResume.candidateName}, Field: ${latestResume.detectedField}, Experience: ${latestResume.experienceLevel}, Overall Score: ${latestResume.overallScore}/10, ATS Score: ${latestResume.atsCompatibility.score}%, Benchmark Role: ${latestResume.industryComparison.benchmarkRole}. Missing Skills: ${latestResume.skillGapAnalysis.missingCriticalSkills.map((s) => s.skill).join(', ')}. Top Recommendations: ${latestResume.improvementSuggestions.slice(0, 3).map((i) => `${i.section}: ${i.action}`).join(' | ')}.`
      );
    }
    if (latestCareer) {
      chunks.push(
        `Latest Career Guidance Plan: ${latestCareer.input.fullName}, Education: ${latestCareer.input.education}, Specialization: ${latestCareer.input.specialization}, Detected Domain: ${latestCareer.detectedDomain}, Interests: ${latestCareer.input.interests}. Suggested Paths: ${latestCareer.careerPaths.map((p) => p.title).join(', ')}.`
      );
    }
    return chunks.join('\n');
  }, [useSessionContext, latestResume, latestCareer]);

  const suggestedQuestions = useMemo(() => {
    if (latestResume) {
      return [
        `How can I improve my ATS score from ${latestResume.atsCompatibility.score}% to 90%+ for ${latestResume.industryComparison.benchmarkRole}?`,
        `Write 3 stronger quantified resume bullet points for my ${latestResume.detectedField} background.`,
        `What interview questions should I prepare for ${latestResume.jobRecommendations[0]?.role || latestResume.industryComparison.benchmarkRole}?`,
      ];
    }
    if (latestCareer) {
      return [
        `Compare the top two career paths in my ${latestCareer.detectedDomain} roadmap.`,
        `What entrance exams or licensing steps should I prioritize after ${latestCareer.input.education}?`,
        `Suggest a realistic portfolio project I can complete in 4 weeks for ${latestCareer.input.specialization}.`,
      ];
    }
    return [
      'How do I write a strong fresher resume with academic projects and limited work experience?',
      'What licensing exams and qualifications are needed to transition from B.Sc. Biology into Clinical Research?',
      'How do I compare pursuing an MBA vs. specialized industry certifications right after graduation?',
    ];
  }, [latestResume, latestCareer]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;
    setError(null);

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    onUpdateMessages(nextHistory);
    setInput('');
    setIsSending(true);

    try {
      const response = await apiSendChatMessage({
        messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        contextSummary,
      });

      const modelMsg: ChatMessage = {
        id: `${Date.now()}-m`,
        role: 'model',
        text: response.reply,
        createdAt: new Date().toISOString(),
        sources: response.sources,
      };
      onUpdateMessages([...nextHistory, modelMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt && pendingPrompt.trim()) {
      const prompt = pendingPrompt;
      onConsumePendingPrompt();
      void sendMessage(prompt);
    }
  }, [pendingPrompt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <section className="bg-white border border-[#E4E2F0] rounded-xl flex flex-col min-h-[640px] max-h-[calc(100vh-140px)]">
      {/* Header */}
      <div className="p-5 lg:px-6 border-b border-[#EFEDF7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#141124]">AI Career Mentor</h1>
          <p className="text-xs text-[#6B6584] mt-0.5">
            Ask career, resume, interview, higher education, or licensing questions across any
            discipline.
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {(latestResume || latestCareer) && (
            <label className="inline-flex items-center gap-2 text-xs text-[#544F6B] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useSessionContext}
                onChange={(e) => setUseSessionContext(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-[#CFCBE3] accent-[#6D28D9]"
              />
              <span>Use my latest analysis context</span>
            </label>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdateMessages([])}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6B6584] hover:text-[#E11D48] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Chat
            </button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-5 lg:p-6 space-y-5">
        {messages.length === 0 ? (
          <div className="max-w-2xl mx-auto py-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#141124]">
                How can GUIDE-FY help you today?
              </h2>
              <p className="text-sm text-[#544F6B]">
                Get tailored guidance on licensing exams, degree prerequisites, interview
                preparation, career transitions, or rewriting weak resume bullets.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#6B6584]">Suggested Prompts</p>
              <div className="divide-y divide-[#EFEDF7] border border-[#E4E2F0] rounded-lg">
                {suggestedQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="w-full text-left px-4 py-3 text-sm text-[#3C3752] hover:bg-[#F3F0FF] hover:text-[#6D28D9] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-3xl rounded-xl px-4 py-3 text-sm ${
                  msg.role === 'user'
                    ? 'bg-[#6D28D9] text-white'
                    : 'bg-[#F7F6FB] border border-[#E4E2F0] text-[#141124]'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                ) : (
                  <div>
                    {renderFormattedText(msg.text)}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-[#E4E2F0] space-y-1.5">
                        <p className="text-[11px] font-medium text-[#6B6584]">
                          Referenced Sources
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1">
                          {msg.sources.map((src, i) => {
                            if (!isSafeExternalUrl(src.url)) return null;
                            return (
                              <a
                                key={i}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#6D28D9] hover:underline"
                              >
                                <span className="truncate max-w-[220px]">{src.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isSending && (
          <div className="flex justify-start">
            <div className="bg-[#F7F6FB] border border-[#E4E2F0] rounded-xl px-4 py-3 text-sm text-[#6B6584]">
              Thinking and verifying details...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Footer */}
      <div className="p-4 lg:px-6 border-t border-[#EFEDF7] space-y-3">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-[#E11D48]" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about resume improvements, career switches, exams, or learning paths..."
            aria-label="Ask the AI Career Mentor"
            disabled={isSending}
            className="flex-1 px-4 py-2.5 text-sm text-[#141124] bg-[#F7F6FB] border border-[#E4E2F0] rounded-lg focus:outline-none focus:bg-white focus:border-[#6D28D9] transition-colors"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#6D28D9] hover:bg-[#5B21B6] disabled:bg-[#CFCBE3] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </section>
  );
}
