import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, MessageSquare, RotateCcw, X } from 'lucide-react';
import { lookupPortfolioFacts } from '../utils/portfolioLookup';
import type { PortfolioData } from '../types/portfolio';

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
  sourceLabel?: string;
}

interface AiPortfolioAssistantProps {
  portfolioData: PortfolioData;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

const DEFAULT_RAILWAY_ASSISTANT_URL =
  'https://my-portfolio-production-fbb1960e.up.railway.app/api/assistant';

export function resolveAssistantEndpoint(): string {
  const configured = (import.meta.env.VITE_ASSISTANT_API_URL || '').trim();
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) {
    return DEFAULT_RAILWAY_ASSISTANT_URL;
  }
  return '/api/assistant';
}

function buildCompactPortfolioContext(data: PortfolioData): PortfolioData {
  return {
    ...data,
    profile: {
      ...data.profile,
      avatarUrl: data.profile.avatarUrl ? '[configured]' : '',
    },
    projects: data.projects.map((p) => ({
      ...p,
      imageUrl: p.imageUrl ? '[configured]' : '',
      galleryImages: undefined,
    })),
  };
}

const STARTER_QUESTIONS = [
  'What legacy systems has Benedict migrated to Laravel?',
  'Tell me about DeskPantry and PawLedger.',
  'What is his work history at LYR Marketing?',
  'What degree and TESDA certifications does he hold?',
];

export function AiPortfolioAssistant({
  portfolioData,
  isOpen,
  onToggle,
  onClose,
}: AiPortfolioAssistantProps) {
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 150);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(timer);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const submitQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading) return;

    setErrorMessage(null);
    const nextHistory: ChatTurn[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setIsLoading(true);

    const endpoint = resolveAssistantEndpoint();

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: trimmed,
          history: messages.map(({ role, text }) => ({ role, text })),
          portfolioData: buildCompactPortfolioContext(portfolioData),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (response.status === 404 || !contentType.includes('application/json')) {
        const directLookup = lookupPortfolioFacts(trimmed, portfolioData);
        setMessages([
          ...nextHistory,
          {
            role: 'model',
            text: directLookup,
            sourceLabel: 'Portfolio Lookup (Static Host)',
          },
        ]);
        return;
      }

      const payload = (await response.json()) as {
        answer?: string;
        provider?: string;
        error?: string;
      };

      if (!response.ok || !payload.answer) {
        throw new Error(
          payload.error || 'The AI assistant is temporarily unavailable. Please try again soon.'
        );
      }

      setMessages([
        ...nextHistory,
        { role: 'model', text: payload.answer, sourceLabel: payload.provider || 'Gemini AI' },
      ]);
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message.trim() : '';
      const isRawTechnical =
        !raw ||
        raw.startsWith('{') ||
        raw.length > 160 ||
        raw.includes('NOT_FOUND') ||
        raw.includes('Failed to fetch') ||
        raw.includes('NetworkError');
      setErrorMessage(
        isRawTechnical
          ? 'The AI assistant is temporarily unavailable right now. Please try again in a moment.'
          : raw
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(input);
  };

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end sm:right-6 sm:bottom-6">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            key="floating-ai-panel"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label="Ask Benedict's Portfolio Assistant"
            className="mb-3 flex h-[min(560px,calc(100vh-7rem))] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[#E2E5E1] bg-white shadow-2xl dark:border-[#222725] dark:bg-[#131618] sm:w-[410px]"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5E1] bg-[#F6F7F5] px-4 py-3.5 dark:border-[#222725] dark:bg-[#0B0D0E]">
              <div className="min-w-0">
                <p className="font-mono text-[11px] text-[#1E4D3B] dark:text-[#34D399]">
                  Verified Portfolio Q&amp;A
                </p>
                <h2 className="truncate font-display text-base font-semibold text-[#111315] dark:text-[#F1F5F9]">
                  Ask {portfolioData.profile.displayName}&apos;s AI
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      setErrorMessage(null);
                    }}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E5E1] bg-white text-[#64748B] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B] dark:border-[#222725] dark:bg-[#131618] dark:text-[#94A3B8] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close AI assistant"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E5E1] bg-white text-[#64748B] transition-colors hover:border-[#1E4D3B] hover:text-[#111315] dark:border-[#222725] dark:bg-[#131618] dark:text-[#94A3B8] dark:hover:border-[#34D399] dark:hover:text-[#F1F5F9]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E2E5E1] bg-[#F6F7F5] p-3.5 text-xs leading-relaxed text-[#475569] dark:border-[#222725] dark:bg-[#0B0D0E] dark:text-[#94A3B8]">
                    {portfolioData.profile.aiDescription?.trim() ||
                      "Ask anything about Benedict's Laravel ERP migrations, multi-tenant SaaS builds, LYR Marketing roles, education, or TESDA certifications. Unlisted details are never guessed."}
                  </div>

                  <div className="space-y-2">
                    <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      Quick Prompts
                    </p>
                    <div className="flex flex-col gap-2">
                      {STARTER_QUESTIONS.map((q) => (
                        <motion.button
                          key={q}
                          type="button"
                          whileHover={{ x: 3 }}
                          whileTap={{ scale: 0.99 }}
                          transition={{ duration: 0.14 }}
                          disabled={isLoading}
                          onClick={() => void submitQuestion(q)}
                          className="w-full rounded-xl border border-[#E2E5E1] bg-white px-3.5 py-2 text-left text-xs font-medium text-[#111315] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B] disabled:opacity-50 dark:border-[#222725] dark:bg-[#171B1A] dark:text-[#F1F5F9] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                        >
                          {q}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {messages.map((turn, idx) => (
                    <motion.div
                      key={`turn-${idx}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className={
                        turn.role === 'user'
                          ? 'ml-6 rounded-xl border border-[#E2E5E1] bg-[#F6F7F5] p-3.5 dark:border-[#222725] dark:bg-[#0B0D0E]'
                          : 'mr-4 rounded-xl border border-[#E2E5E1] bg-white p-3.5 dark:border-[#222725] dark:bg-[#171B1A]'
                      }
                    >
                      <p className="font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                        {turn.role === 'user'
                          ? 'You'
                          : turn.sourceLabel || 'Portfolio Assistant'}
                      </p>
                      <div className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#111315] dark:text-[#F1F5F9]">
                        {turn.text}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mr-4 rounded-xl border border-[#E2E5E1] bg-white p-3.5 dark:border-[#222725] dark:bg-[#171B1A]"
                >
                  <p className="font-mono text-[11px] text-[#1E4D3B] dark:text-[#34D399]">
                    Checking verified portfolio records...
                  </p>
                </motion.div>
              )}

              {errorMessage && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                  {errorMessage}
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            <form
              onSubmit={handleSubmit}
              className="border-t border-[#E2E5E1] bg-[#F6F7F5] p-3 dark:border-[#222725] dark:bg-[#0B0D0E]"
            >
              <div className="flex items-center gap-2">
                <label htmlFor="floating-ai-input" className="sr-only">
                  Ask a question about Benedict Asehan Lu&apos;s portfolio
                </label>
                <input
                  ref={inputRef}
                  id="floating-ai-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={1500}
                  placeholder="Ask about projects, Laravel, or experience..."
                  className="min-w-0 flex-1 rounded-xl border border-[#E2E5E1] bg-white px-3.5 py-2 text-xs text-[#111315] placeholder:text-[#64748B]/70 focus:border-[#1E4D3B] focus:outline-none dark:border-[#222725] dark:bg-[#131618] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/60 dark:focus:border-[#34D399]"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  aria-label="Send question"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1E4D3B] text-white transition-colors hover:bg-[#15382B] disabled:opacity-50 dark:bg-[#34D399] dark:text-[#0B0D0E] dark:hover:bg-[#10B981]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Compact Floating Launcher Button */}
      <motion.button
        type="button"
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.97 }}
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close portfolio AI chat' : 'Open portfolio AI chat'}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1E4D3B] px-3.5 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-[#15382B] whitespace-nowrap shrink-0 dark:bg-[#34D399] dark:text-[#0B0D0E] dark:hover:bg-[#10B981] sm:h-11 sm:rounded-2xl sm:px-4"
      >
        {isOpen ? (
          <>
            <X className="h-4 w-4" />
            <span>Close AI</span>
          </>
        ) : (
          <>
            <MessageSquare className="h-4 w-4" />
            <span>Ask AI</span>
          </>
        )}
      </motion.button>
    </div>
  );
}
