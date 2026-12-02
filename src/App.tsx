import { useEffect, useMemo, useState } from 'react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useScroll,
  useSpring,
} from 'motion/react';
import { ArrowRight, ArrowUpRight, Github, Layers, Moon, Sun } from 'lucide-react';
import { AdminPortal } from './components/AdminPortal';
import { AiPortfolioAssistant } from './components/AiPortfolioAssistant';
import { ProjectBlueprintGraphic } from './components/ProjectBlueprintGraphic';
import { ProjectDrawer } from './components/ProjectDrawer';
import { TechLogoMarquee } from './components/TechLogoMarquee';
import { SEED_PORTFOLIO_DATA } from './data/seedPortfolioData';
import { sanitizeHttpUrl, subscribeToPortfolio } from './firebase/portfolioService';
import type { PortfolioData, PortfolioProject, ProjectCategory } from './types/portfolio';

type FilterOption = 'All' | ProjectCategory;

const FILTER_OPTIONS: FilterOption[] = [
  'All',
  'Full-Stack Web',
  'SaaS & Mobile',
  'Systems & ERP',
];

const EASE_CURVE = [0.16, 1, 0.3, 1] as const;

function formatGithubHandle(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.pathname.replace(/^\/+|\/+$/g, '') || url;
  } catch {
    return url;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function checkSecretAdminTrigger(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (
    hash === '#admin-vault' ||
    hash === '#/vault-benedict' ||
    params.get('admin') === 'true'
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('portfolio-theme') === 'dark';
  });

  const [remotePortfolio, setRemotePortfolio] = useState<PortfolioData>(SEED_PORTFOLIO_DATA);
  const [hasRemoteRecords, setHasRemoteRecords] = useState(false);
  const [localOverride, setLocalOverride] = useState<PortfolioData | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<FilterOption>('All');
  const [activeProject, setActiveProject] = useState<PortfolioProject | null>(null);
  const [selectedExpId, setSelectedExpId] = useState<string>('');
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(() => checkSecretAdminTrigger());

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('portfolio-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('portfolio-theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const unsub = subscribeToPortfolio(isAdminAuthenticated, (data, hasRemote) => {
      setRemotePortfolio(data);
      setHasRemoteRecords(hasRemote);
    });
    return () => unsub();
  }, [isAdminAuthenticated]);

  useEffect(() => {
    const handleHashChange = () => {
      if (checkSecretAdminTrigger()) {
        setIsAdminOpen(true);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsAdminOpen((prev) => !prev);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleCloseAdmin = () => {
    setIsAdminOpen(false);
    if (checkSecretAdminTrigger()) {
      const cleanUrl = window.location.pathname;
      window.history.replaceState(null, '', cleanUrl);
    }
  };

  const activePortfolio = localOverride ?? remotePortfolio;
  const { profile, projects, experiences, credentials, skillGroups } = activePortfolio;

  const visibleProjects = useMemo(() => {
    const published = projects.filter((p) => p.published);
    if (selectedCategory === 'All') return published;
    return published.filter((p) => p.category === selectedCategory);
  }, [projects, selectedCategory]);

  const visibleExperiences = useMemo(
    () => experiences.filter((e) => e.published),
    [experiences]
  );

  const activeExperience = useMemo(() => {
    if (visibleExperiences.length === 0) return null;
    return (
      visibleExperiences.find((e) => e.id === selectedExpId) ?? visibleExperiences[0]
    );
  }, [visibleExperiences, selectedExpId]);

  const visibleCredentials = useMemo(
    () => credentials.filter((c) => c.published),
    [credentials]
  );

  const educationItems = useMemo(
    () => visibleCredentials.filter((c) => c.kind === 'Education'),
    [visibleCredentials]
  );

  const certificationItems = useMemo(
    () => visibleCredentials.filter((c) => c.kind === 'Certification'),
    [visibleCredentials]
  );

  const visibleSkills = useMemo(
    () => skillGroups.filter((s) => s.published),
    [skillGroups]
  );

  const currentRoleSummary = visibleExperiences[0]
    ? `${visibleExperiences[0].role} · ${visibleExperiences[0].organization}`
    : profile.roleTitle;

  const primaryEducation = educationItems[0]
    ? `${educationItems[0].title} · ${educationItems[0].issuer}`
    : '';

  const safeAvatarUrl = sanitizeHttpUrl(profile.avatarUrl);
  const avatarSource =
    safeAvatarUrl || (profile.avatarUrl?.startsWith('data:image/') ? profile.avatarUrl : '');

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F6F7F5] text-[#111315] transition-colors duration-200 dark:bg-[#0B0D0E] dark:text-[#F1F5F9]">
        {/* Top Scroll Progress Hairline */}
        <motion.div
          style={{ scaleX }}
          className="fixed top-0 right-0 left-0 z-40 h-[2px] origin-left bg-[#1E4D3B] dark:bg-[#34D399]"
        />

        {/* Strict 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E2E5E1]/90 bg-[#F6F7F5]/85 backdrop-blur-md dark:border-[#222725]/90 dark:bg-[#0B0D0E]/85">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
            <a
              href="#top"
              className="font-display text-lg font-semibold tracking-tight text-[#111315] whitespace-nowrap shrink-0 dark:text-[#F1F5F9]"
            >
              {profile.displayName}
            </a>

            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-7 text-sm font-medium text-[#475569] md:flex dark:text-[#94A3B8]"
            >
              <a
                href="#work"
                className="underline-offset-4 transition-colors hover:text-[#111315] hover:underline whitespace-nowrap shrink-0 dark:hover:text-[#F1F5F9]"
              >
                Work
              </a>
              <a
                href="#experience"
                className="underline-offset-4 transition-colors hover:text-[#111315] hover:underline whitespace-nowrap shrink-0 dark:hover:text-[#F1F5F9]"
              >
                Experience
              </a>
              <a
                href="#credentials"
                className="underline-offset-4 transition-colors hover:text-[#111315] hover:underline whitespace-nowrap shrink-0 dark:hover:text-[#F1F5F9]"
              >
                Credentials
              </a>
              <a
                href="#skills"
                className="underline-offset-4 transition-colors hover:text-[#111315] hover:underline whitespace-nowrap shrink-0 dark:hover:text-[#F1F5F9]"
              >
                Skills
              </a>
            </nav>

            <button
              type="button"
              onClick={() => setIsChatOpen(true)}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#1E4D3B] px-4 text-xs font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#15382B] whitespace-nowrap shrink-0 dark:bg-[#34D399] dark:text-[#0B0D0E] dark:hover:bg-[#10B981]"
            >
              Ask AI
            </button>
          </div>
        </header>

        <main id="top" className="mx-auto max-w-[1200px] px-6">
          {/* Modern Architectural Split Hero */}
          <section className="py-12 lg:py-20">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_CURVE }}
              className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E5E1] pb-4 dark:border-[#222725]"
            >
              <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span>{profile.location}</span>
                <span className="mx-2" aria-hidden="true">
                  ·
                </span>
                <span>{profile.roleTitle}</span>
              </p>
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#E2E5E1] bg-white px-3.5 text-xs font-medium text-[#475569] transition-colors hover:border-[#1E4D3B] hover:text-[#111315] whitespace-nowrap shrink-0 dark:border-[#222725] dark:bg-[#131618] dark:text-[#94A3B8] dark:hover:border-[#34D399] dark:hover:text-[#F1F5F9]"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{darkMode ? 'Light' : 'Dark'}</span>
              </button>
            </motion.div>

            <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.05, ease: EASE_CURVE }}
                className="flex flex-col justify-between lg:col-span-7"
              >
                <div>
                  <h1 className="font-display text-[clamp(2.35rem,4.3vw,3.85rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-balance">
                    {profile.headline}
                  </h1>
                  <p className="mt-6 max-w-[62ch] text-base leading-[1.7] text-[#475569] dark:text-[#94A3B8]">
                    {profile.bio}
                  </p>
                </div>

                <div className="mt-10 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#work"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1E4D3B] px-6 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#15382B] whitespace-nowrap shrink-0 dark:bg-[#34D399] dark:text-[#0B0D0E] dark:hover:bg-[#10B981]"
                  >
                    <span>Explore Projects</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsChatOpen(true)}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#E2E5E1] bg-white px-6 text-sm font-medium text-[#111315] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1E4D3B] hover:text-[#1E4D3B] whitespace-nowrap shrink-0 dark:border-[#222725] dark:bg-[#131618] dark:text-[#F1F5F9] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                  >
                    <span>Ask About My Work</span>
                  </button>
                </div>
              </motion.div>

              <motion.aside
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.14, ease: EASE_CURVE }}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E5E1] bg-white shadow-sm dark:border-[#222725] dark:bg-[#131618] lg:col-span-5"
              >
                <div className="flex items-center gap-5 border-b border-[#E2E5E1] p-6 dark:border-[#222725]">
                  {avatarSource ? (
                    <img
                      src={avatarSource}
                      alt={profile.fullName}
                      referrerPolicy="no-referrer"
                      className="h-20 w-20 shrink-0 rounded-2xl border border-[#E2E5E1] object-cover dark:border-[#222725]"
                    />
                  ) : (
                    <div
                      aria-label={profile.fullName}
                      className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#1E4D3B] font-display text-2xl font-semibold tracking-tight text-white dark:bg-[#34D399] dark:text-[#0B0D0E]"
                    >
                      {getInitials(profile.fullName)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-display text-xl font-semibold tracking-tight">
                      {profile.fullName}
                    </p>
                    {profile.origin && (
                      <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {profile.origin}
                      </p>
                    )}
                  </div>
                </div>

                <dl className="divide-y divide-[#E2E5E1] text-sm dark:divide-[#222725]">
                  <div className="px-6 py-4">
                    <dt className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      Current Role
                    </dt>
                    <dd className="mt-1 font-medium leading-snug">{currentRoleSummary}</dd>
                  </div>

                  {primaryEducation && (
                    <div className="px-6 py-4">
                      <dt className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        Education
                      </dt>
                      <dd className="mt-1 leading-snug text-[#475569] dark:text-[#94A3B8]">
                        {primaryEducation}
                      </dd>
                    </div>
                  )}

                  {profile.githubAccounts.length > 0 && (
                    <div className="px-6 py-4">
                      <dt className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        GitHub Profiles
                      </dt>
                      <dd className="mt-2 flex flex-wrap gap-4">
                        {profile.githubAccounts.map((rawUrl) => {
                          const safeUrl = sanitizeHttpUrl(rawUrl);
                          if (!safeUrl) return null;
                          return (
                            <a
                              key={safeUrl}
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#1E4D3B] underline-offset-4 transition-transform duration-150 hover:translate-x-0.5 hover:underline dark:text-[#34D399]"
                            >
                              <Github className="h-3.5 w-3.5" />
                              <span>{formatGithubHandle(safeUrl)}</span>
                            </a>
                          );
                        })}
                      </dd>
                    </div>
                  )}
                </dl>
              </motion.aside>
            </div>
          </section>

          {/* Interactive Projects Showcase */}
          <section id="work" className="border-t border-[#E2E5E1] py-16 dark:border-[#222725] lg:py-20">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: EASE_CURVE }}
              className="flex flex-col justify-between gap-6 pb-8 md:flex-row md:items-end"
            >
              <div>
                <p className="font-mono text-xs text-[#1E4D3B] dark:text-[#34D399]">
                  01. Selected Systems &amp; Repositories
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                  Engineering Work
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Filter projects by category"
                className="relative flex flex-wrap gap-1 rounded-xl border border-[#E2E5E1] bg-white p-1 dark:border-[#222725] dark:bg-[#131618]"
              >
                {FILTER_OPTIONS.map((category) => {
                  const isActive = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedCategory(category)}
                      className={`relative z-10 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'text-white dark:text-[#0B0D0E]'
                          : 'text-[#475569] hover:text-[#111315] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="projectFilterIndicator"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 -z-10 rounded-lg bg-[#1E4D3B] dark:bg-[#34D399]"
                        />
                      )}
                      {category}
                    </button>
                  );
                })}
              </div>
            </motion.div>

            {visibleProjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E2E5E1] bg-white p-8 text-sm text-[#475569] dark:border-[#222725] dark:bg-[#131618] dark:text-[#94A3B8]">
                No published projects in this category yet.
              </div>
            ) : (
              <motion.div layout className="grid gap-6 lg:grid-cols-2">
                <AnimatePresence mode="popLayout">
                  {visibleProjects.map((project, index) => {
                    const safeRepo = sanitizeHttpUrl(project.repoUrl);
                    const safeLive = sanitizeHttpUrl(project.liveUrl);
                    const safeImage = sanitizeHttpUrl(project.imageUrl);
                    const imageSrc =
                      safeImage ||
                      (project.imageUrl?.startsWith('data:image/') ? project.imageUrl : '');

                    return (
                      <motion.article
                        layout
                        key={project.id}
                        initial={{ opacity: 0, y: 16, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        whileHover={{ y: -4 }}
                        transition={{ duration: 0.25, ease: EASE_CURVE }}
                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E5E1] bg-white shadow-sm transition-colors hover:border-[#1E4D3B]/50 dark:border-[#222725] dark:bg-[#131618] dark:hover:border-[#34D399]/50"
                      >
                        <div>
                          <div
                            onClick={() => setActiveProject(project)}
                            className="cursor-pointer overflow-hidden border-b border-[#E2E5E1] dark:border-[#222725]"
                          >
                            {imageSrc ? (
                              <img
                                src={imageSrc}
                                alt={project.title}
                                referrerPolicy="no-referrer"
                                className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="transition-transform duration-300 group-hover:scale-[1.02]">
                                <ProjectBlueprintGraphic
                                  category={project.category}
                                  slug={project.slug}
                                />
                              </div>
                            )}
                          </div>

                          <div className="p-6 sm:p-7">
                            <div className="flex items-center justify-between gap-4 font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                              <span>
                                <span className="tabular-nums">
                                  {String(index + 1).padStart(2, '0')}
                                </span>{' '}
                                · {project.category}
                              </span>
                              {project.featured && (
                                <span className="text-[#1E4D3B] dark:text-[#34D399]">
                                  Featured
                                </span>
                              )}
                            </div>

                            <h3 className="mt-3 font-display text-2xl font-semibold leading-snug tracking-tight">
                              <button
                                type="button"
                                onClick={() => setActiveProject(project)}
                                className="text-left transition-colors hover:text-[#1E4D3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B] dark:hover:text-[#34D399]"
                              >
                                {project.title}
                              </button>
                            </h3>

                            <p className="mt-2.5 text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                              {project.summary}
                            </p>

                            {project.highlights.length > 0 && (
                              <ul className="mt-5 space-y-1.5 border-t border-[#E2E5E1] pt-4 text-xs leading-relaxed text-[#111315] dark:border-[#222725] dark:text-[#E2E8F0]">
                                {project.highlights.slice(0, 3).map((hl, hlIdx) => (
                                  <li
                                    key={`${project.id}-card-hl-${hlIdx}`}
                                    className="flex gap-2"
                                  >
                                    <span
                                      aria-hidden="true"
                                      className="font-mono text-[#1E4D3B] dark:text-[#34D399]"
                                    >
                                      →
                                    </span>
                                    <span>{hl}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>

                        <div className="border-t border-[#E2E5E1] bg-[#FAFBFA] px-6 py-4 dark:border-[#222725] dark:bg-[#101314] sm:px-7">
                          {project.stack.length > 0 && (
                            <p className="font-mono text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                              {project.stack.join(' · ')}
                            </p>
                          )}

                          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-4">
                            <button
                              type="button"
                              onClick={() => setActiveProject(project)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4D3B] underline-offset-4 transition-transform duration-150 hover:translate-x-0.5 hover:underline dark:text-[#34D399]"
                            >
                              <span>Inspect Architecture</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>

                            <div className="flex items-center gap-4">
                              {safeRepo && (
                                <a
                                  href={safeRepo}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-mono text-xs text-[#475569] underline-offset-4 hover:text-[#111315] hover:underline dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
                                >
                                  <Github className="h-3.5 w-3.5" />
                                  <span>Repo</span>
                                </a>
                              )}
                              {safeLive && (
                                <a
                                  href={safeLive}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-mono text-xs text-[#475569] underline-offset-4 hover:text-[#111315] hover:underline dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
                                >
                                  <span>Live</span>
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            )}
          </section>

          {/* Interactive Career Timeline & Credentials Bento */}
          <section
            id="experience"
            className="border-t border-[#E2E5E1] py-16 dark:border-[#222725] lg:py-20"
          >
            <div className="grid gap-10 lg:grid-cols-12">
              {/* Interactive Career Timeline */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, ease: EASE_CURVE }}
                className="lg:col-span-7"
              >
                <p className="font-mono text-xs text-[#1E4D3B] dark:text-[#34D399]">
                  02. Career Progression
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Work Experience
                </h2>

                <div className="mt-8 space-y-3">
                  {visibleExperiences.map((exp) => {
                    const isSelected = activeExperience?.id === exp.id;
                    return (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => setSelectedExpId(exp.id)}
                        className={`relative block w-full rounded-2xl border p-5 text-left transition-all duration-200 ${
                          isSelected
                            ? 'border-[#1E4D3B] bg-white shadow-sm dark:border-[#34D399] dark:bg-[#131618]'
                            : 'border-[#E2E5E1] bg-white/60 hover:border-[#1E4D3B]/40 hover:bg-white dark:border-[#222725] dark:bg-[#131618]/60 dark:hover:border-[#34D399]/40 dark:hover:bg-[#131618]'
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="font-display text-lg font-semibold">{exp.role}</h3>
                          <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                            {exp.period}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-[#1E4D3B] dark:text-[#34D399]">
                          {exp.organization}
                          {exp.location ? ` · ${exp.location}` : ''}
                        </p>

                        <AnimatePresence initial={false}>
                          {isSelected && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.22, ease: EASE_CURVE }}
                              className="overflow-hidden"
                            >
                              <p className="mt-3 border-t border-[#E2E5E1] pt-3 text-sm leading-relaxed text-[#475569] dark:border-[#222725] dark:text-[#94A3B8]">
                                {exp.details}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </button>
                    );
                  })}
                </div>
              </motion.div>

              {/* Education & TESDA Certifications */}
              <motion.div
                id="credentials"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: 0.08, ease: EASE_CURVE }}
                className="lg:col-span-5"
              >
                <p className="font-mono text-xs text-[#1E4D3B] dark:text-[#34D399]">
                  03. Academic &amp; National Credentials
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Education &amp; Certifications
                </h2>

                <div className="mt-8 space-y-5">
                  {educationItems.length > 0 && (
                    <div className="rounded-2xl border border-[#E2E5E1] bg-white p-6 shadow-sm dark:border-[#222725] dark:bg-[#131618]">
                      <h3 className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                        University Degree
                      </h3>
                      <div className="mt-4 space-y-5">
                        {educationItems.map((edu) => (
                          <div key={edu.id}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <p className="font-display text-lg font-semibold leading-snug">
                                {edu.title}
                              </p>
                              <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                                {edu.period}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
                              {edu.issuer}
                            </p>
                            {edu.details && (
                              <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                                {edu.details}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {certificationItems.length > 0 && (
                    <div className="rounded-2xl border border-[#E2E5E1] bg-white p-6 shadow-sm dark:border-[#222725] dark:bg-[#131618]">
                      <h3 className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                        TESDA National Certifications
                      </h3>
                      <div className="mt-4 divide-y divide-[#E2E5E1] dark:divide-[#222725]">
                        {certificationItems.map((cert) => (
                          <div
                            key={cert.id}
                            className="flex flex-wrap items-baseline justify-between gap-2 py-3.5 first:pt-0 last:pb-0"
                          >
                            <div>
                              <p className="text-sm font-semibold">{cert.title}</p>
                              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                                {cert.issuer}
                              </p>
                            </div>
                            <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                              {cert.period}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          </section>

          {/* Skills Bento Grid */}
          <section id="skills" className="border-t border-[#E2E5E1] py-16 dark:border-[#222725] lg:py-20">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: EASE_CURVE }}
            >
              <p className="font-mono text-xs text-[#1E4D3B] dark:text-[#34D399]">
                04. Technical Capabilities
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Engineering &amp; Operations Matrix
              </h2>
            </motion.div>

            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {visibleSkills.map((group, idx) => (
                <motion.div
                  key={group.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.35, delay: idx * 0.04, ease: EASE_CURVE }}
                  className="rounded-2xl border border-[#E2E5E1] bg-white p-6 shadow-sm transition-colors hover:border-[#1E4D3B]/45 dark:border-[#222725] dark:bg-[#131618] dark:hover:border-[#34D399]/45"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-semibold">{group.category}</h3>
                    <Layers className="h-4 w-4 text-[#1E4D3B] dark:text-[#34D399]" aria-hidden="true" />
                  </div>
                  <ul className="mt-4 space-y-2 border-t border-[#E2E5E1] pt-4 font-mono text-xs dark:border-[#222725]">
                    {group.items.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-[#111315] dark:text-[#E2E8F0]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-0.5 text-[#1E4D3B] dark:text-[#34D399]"
                        >
                          /
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ))}
            </div>
          </section>

        </main>

        {/* Footer with Looping Tech Stack Logos & Minimalist Colophon */}
        <footer className="border-t border-[#E2E5E1] bg-white dark:border-[#222725] dark:bg-[#131618]">
          <TechLogoMarquee />
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-8 pr-28 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <p>
              © {new Date().getFullYear()} {profile.fullName}. {profile.location}.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              {profile.contactEmail && (
                <a
                  href={`mailto:${profile.contactEmail}`}
                  className="underline-offset-4 hover:text-[#111315] hover:underline dark:hover:text-[#F1F5F9]"
                >
                  {profile.contactEmail}
                </a>
              )}
              {profile.githubAccounts.map((rawUrl) => {
                const safeUrl = sanitizeHttpUrl(rawUrl);
                if (!safeUrl) return null;
                return (
                  <a
                    key={`footer-${safeUrl}`}
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono underline-offset-4 hover:text-[#111315] hover:underline dark:hover:text-[#F1F5F9]"
                  >
                    github.com/{formatGithubHandle(safeUrl)}
                  </a>
                );
              })}
            </div>
          </div>
        </footer>

        {/* Floating AI Portfolio Assistant */}
        <AiPortfolioAssistant
          portfolioData={activePortfolio}
          isOpen={isChatOpen}
          onToggle={() => setIsChatOpen((prev) => !prev)}
          onClose={() => setIsChatOpen(false)}
        />

        {/* Animated Project Detail Drawer */}
        <ProjectDrawer project={activeProject} onClose={() => setActiveProject(null)} />

        {/* Hidden Admin CMS Portal */}
        <AdminPortal
          isOpen={isAdminOpen}
          onClose={handleCloseAdmin}
          portfolioData={activePortfolio}
          hasRemoteRecords={hasRemoteRecords}
          onLocalOverride={setLocalOverride}
          onAdminAuthChange={setIsAdminAuthenticated}
        />
      </div>
    </MotionConfig>
  );
}
