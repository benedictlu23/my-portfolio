import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Expand,
  Github,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { getProjectImages, sanitizeHttpUrl } from '../firebase/portfolioService';
import type { PortfolioProject } from '../types/portfolio';
import { ProjectBlueprintGraphic } from './ProjectBlueprintGraphic';

interface ProjectDrawerProps {
  project: PortfolioProject | null;
  onClose: () => void;
}

const AUTO_ADVANCE_MS = 3800;

export function ProjectDrawer({ project, onClose }: ProjectDrawerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTourPaused, setIsTourPaused] = useState(false);
  const [isDrawerHovered, setIsDrawerHovered] = useState(false);

  const images = project ? getProjectImages(project) : [];
  const totalImages = images.length;
  const safeIndex = totalImages > 0 ? activeIndex % totalImages : 0;
  const activeImage = images[safeIndex] ?? '';

  useEffect(() => {
    setActiveIndex(0);
    setIsModalOpen(false);
    setIsTourPaused(false);
  }, [project?.id]);

  useEffect(() => {
    if (!project || totalImages <= 1 || isTourPaused) return;
    if (!isModalOpen && isDrawerHovered) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalImages);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [project, totalImages, isTourPaused, isModalOpen, isDrawerHovered]);

  useEffect(() => {
    if (!project) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isModalOpen) {
          setIsModalOpen(false);
        } else {
          onClose();
        }
        return;
      }
      if (totalImages > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        if (e.key === 'ArrowRight') {
          setActiveIndex((prev) => (prev + 1) % totalImages);
        } else {
          setActiveIndex((prev) => (prev - 1 + totalImages) % totalImages);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, isModalOpen, totalImages, onClose]);

  const safeRepoUrl = project ? sanitizeHttpUrl(project.repoUrl) : '';
  const safeLiveUrl = project ? sanitizeHttpUrl(project.liveUrl) : '';

  const goToPrev = () => {
    if (totalImages <= 1) return;
    setActiveIndex((prev) => (prev - 1 + totalImages) % totalImages);
  };

  const goToNext = () => {
    if (totalImages <= 1) return;
    setActiveIndex((prev) => (prev + 1) % totalImages);
  };

  return (
    <>
      <AnimatePresence>
        {project && (
          <motion.div
            key="project-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-drawer-title"
            onClick={onClose}
          >
            <motion.div
              key="project-drawer-panel"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto border-l border-[#E2E5E1] bg-[#F6F7F5] text-[#111315] shadow-2xl dark:border-[#222725] dark:bg-[#0B0D0E] dark:text-[#F1F5F9]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E5E1] bg-[#F6F7F5]/95 px-6 py-4 backdrop-blur-sm dark:border-[#222725] dark:bg-[#0B0D0E]/95 sm:px-8">
                <div className="flex items-center gap-2 font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                  <span>{project.category}</span>
                  {project.featured && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#1E4D3B] dark:text-[#34D399]">Featured Build</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close project details"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E5E1] bg-white text-[#111315] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B] dark:border-[#222725] dark:bg-[#131618] dark:text-[#F1F5F9] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-8 p-6 sm:p-8">
                <div>
                  <h2
                    id="project-drawer-title"
                    className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance sm:text-4xl"
                  >
                    {project.title}
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                    {project.summary}
                  </p>
                </div>

                {/* Project Media Carousel / Cover Viewer */}
                <div className="space-y-3">
                  <div
                    onMouseEnter={() => setIsDrawerHovered(true)}
                    onMouseLeave={() => setIsDrawerHovered(false)}
                    className="group relative overflow-hidden rounded-2xl border border-[#E2E5E1] bg-white dark:border-[#222725] dark:bg-[#131618]"
                  >
                    {totalImages > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsModalOpen(true)}
                          aria-label={`Open full screen gallery view for ${project.title}`}
                          className="relative block w-full cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B]"
                        >
                          <div className="relative h-64 w-full overflow-hidden sm:h-80">
                            <AnimatePresence mode="wait">
                              <motion.img
                                key={`${project.id}-slide-${safeIndex}`}
                                src={activeImage}
                                alt={`${project.title} preview ${safeIndex + 1}`}
                                referrerPolicy="no-referrer"
                                initial={{ opacity: 0, scale: 1.02 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                                className="h-full w-full object-cover"
                              />
                            </AnimatePresence>
                          </div>

                          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 via-black/30 to-transparent px-4 py-3 text-white">
                            <span className="font-mono text-[11px]">
                              {safeIndex === 0 ? 'Cover · ' : ''}
                              {String(safeIndex + 1).padStart(2, '0')} /{' '}
                              {String(totalImages).padStart(2, '0')}
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] opacity-90">
                              <Expand className="h-3.5 w-3.5" />
                              <span>Click to tour gallery</span>
                            </span>
                          </div>
                        </button>

                        {totalImages > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                goToPrev();
                              }}
                              aria-label="Previous image"
                              className="absolute top-1/2 left-3 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur-xs transition-opacity hover:bg-black/75 sm:opacity-0 sm:group-hover:opacity-100"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                goToNext();
                              }}
                              aria-label="Next image"
                              className="absolute top-1/2 right-3 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur-xs transition-opacity hover:bg-black/75 sm:opacity-0 sm:group-hover:opacity-100"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <ProjectBlueprintGraphic category={project.category} slug={project.slug} />
                    )}
                  </div>

                  {totalImages > 1 && (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-1 items-center gap-2 overflow-x-auto pb-1">
                        {images.map((imgSrc, idx) => {
                          const isCurrent = idx === safeIndex;
                          return (
                            <button
                              key={`${project.id}-thumb-${idx}`}
                              type="button"
                              onClick={() => {
                                setActiveIndex(idx);
                                setIsModalOpen(true);
                              }}
                              aria-label={`View image ${idx + 1} of ${totalImages}`}
                              className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border transition-all ${
                                isCurrent
                                  ? 'border-[#1E4D3B] ring-2 ring-[#1E4D3B]/30 dark:border-[#34D399] dark:ring-[#34D399]/30'
                                  : 'border-[#E2E5E1] opacity-70 hover:opacity-100 dark:border-[#222725]'
                              }`}
                            >
                              <img
                                src={imgSrc}
                                alt={`${project.title} thumbnail ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                              {idx === 0 && (
                                <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 py-0.5 font-mono text-[9px] text-white">
                                  Cover
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsTourPaused((prev) => !prev)}
                        aria-label={isTourPaused ? 'Resume auto carousel' : 'Pause auto carousel'}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#E2E5E1] bg-white px-3 font-mono text-[11px] text-[#475569] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B] dark:border-[#222725] dark:bg-[#131618] dark:text-[#94A3B8] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                      >
                        {isTourPaused ? (
                          <>
                            <Play className="h-3 w-3" />
                            <span>Auto</span>
                          </>
                        ) : (
                          <>
                            <Pause className="h-3 w-3" />
                            <span>Pause</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-3 border-t border-[#E2E5E1] pt-6 dark:border-[#222725]">
                  <h3 className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Architecture &amp; Scope
                  </h3>
                  <p className="text-[15px] leading-relaxed text-[#111315] dark:text-[#F1F5F9]">
                    {project.description}
                  </p>
                </div>

                {project.problemSolved && project.problemSolved.trim().length > 0 && (
                  <div className="space-y-3 border-t border-[#E2E5E1] pt-6 dark:border-[#222725]">
                    <h3 className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Problem &amp; Resolution
                    </h3>
                    <p className="text-[15px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                      {project.problemSolved}
                    </p>
                  </div>
                )}

                {project.highlights.length > 0 && (
                  <div className="space-y-3 border-t border-[#E2E5E1] pt-6 dark:border-[#222725]">
                    <h3 className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Verified Implementation Highlights
                    </h3>
                    <ul className="space-y-2.5">
                      {project.highlights.map((item, idx) => (
                        <li
                          key={`${project.id}-hl-${idx}`}
                          className="flex items-start gap-3 text-[15px] leading-relaxed"
                        >
                          <span className="mt-0.5 font-mono text-xs tabular-nums text-[#1E4D3B] dark:text-[#34D399]">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {project.stack.length > 0 && (
                  <div className="space-y-3 border-t border-[#E2E5E1] pt-6 dark:border-[#222725]">
                    <h3 className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Stack &amp; Capabilities
                    </h3>
                    <p className="font-mono text-xs leading-relaxed text-[#111315] dark:text-[#E2E8F0]">
                      {project.stack.join(' · ')}
                    </p>
                  </div>
                )}

                {(safeRepoUrl || safeLiveUrl) && (
                  <div className="flex flex-wrap gap-3 border-t border-[#E2E5E1] pt-6 dark:border-[#222725]">
                    {safeLiveUrl && (
                      <a
                        href={safeLiveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl bg-[#1E4D3B] px-5 py-2.5 text-sm font-medium text-white transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#15382B] dark:bg-[#34D399] dark:text-[#0B0D0E]"
                      >
                        <span>Visit Live System</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    )}
                    {safeRepoUrl && (
                      <a
                        href={safeRepoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-[#E2E5E1] bg-white px-5 py-2.5 text-sm font-medium text-[#111315] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#1E4D3B] hover:text-[#1E4D3B] dark:border-[#222725] dark:bg-[#131618] dark:text-[#F1F5F9] dark:hover:border-[#34D399] dark:hover:text-[#34D399]"
                      >
                        <Github className="h-4 w-4" />
                        <span>View Repository</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Auto-Switching Carousel Tour Modal */}
      <AnimatePresence>
        {project && isModalOpen && totalImages > 0 && (
          <motion.div
            key="project-gallery-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-label={`${project.title} gallery tour`}
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 z-[70] flex flex-col justify-between bg-black/92 p-4 text-white backdrop-blur-md sm:p-6"
          >
            {/* Top Bar */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="font-mono text-xs text-white/70">
                  {safeIndex === 0 ? 'Cover Image · ' : ''}
                  {String(safeIndex + 1).padStart(2, '0')} / {String(totalImages).padStart(2, '0')}
                </p>
                <p className="truncate font-display text-base font-semibold text-white">
                  {project.title}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {totalImages > 1 && (
                  <button
                    type="button"
                    onClick={() => setIsTourPaused((prev) => !prev)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 font-mono text-xs text-white transition-colors hover:bg-white/20"
                  >
                    {isTourPaused ? (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        <span>Play Tour</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pause Tour</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  aria-label="Close gallery modal"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Center Carousel Stage */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative mx-auto flex w-full max-w-5xl flex-1 items-center justify-center py-4"
            >
              {totalImages > 1 && (
                <button
                  type="button"
                  onClick={goToPrev}
                  aria-label="Previous gallery image"
                  className="absolute left-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-black/60 text-white transition-colors hover:bg-black/85 sm:left-2"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              <div className="relative flex max-h-[72vh] w-full items-center justify-center overflow-hidden rounded-2xl">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={`modal-slide-${project.id}-${safeIndex}`}
                    src={activeImage}
                    alt={`${project.title} screenshot ${safeIndex + 1}`}
                    referrerPolicy="no-referrer"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="max-h-[72vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
                  />
                </AnimatePresence>
              </div>

              {totalImages > 1 && (
                <button
                  type="button"
                  onClick={goToNext}
                  aria-label="Next gallery image"
                  className="absolute right-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-black/60 text-white transition-colors hover:bg-black/85 sm:right-2"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* Bottom Thumbnail Strip */}
            {totalImages > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="mx-auto flex max-w-5xl items-center justify-center gap-2 overflow-x-auto pb-1"
              >
                {images.map((imgSrc, idx) => {
                  const isCurrent = idx === safeIndex;
                  return (
                    <button
                      key={`modal-thumb-${project.id}-${idx}`}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Jump to image ${idx + 1}`}
                      className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border transition-all ${
                        isCurrent
                          ? 'border-[#34D399] ring-2 ring-[#34D399]/50'
                          : 'border-white/20 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgSrc}
                        alt={`Thumbnail ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
