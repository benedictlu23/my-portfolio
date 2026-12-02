import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Github, X } from 'lucide-react';
import { sanitizeHttpUrl } from '../firebase/portfolioService';
import type { PortfolioProject } from '../types/portfolio';
import { ProjectBlueprintGraphic } from './ProjectBlueprintGraphic';

interface ProjectDrawerProps {
  project: PortfolioProject | null;
  onClose: () => void;
}

export function ProjectDrawer({ project, onClose }: ProjectDrawerProps) {
  useEffect(() => {
    if (!project) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, onClose]);

  const safeRepoUrl = project ? sanitizeHttpUrl(project.repoUrl) : '';
  const safeLiveUrl = project ? sanitizeHttpUrl(project.liveUrl) : '';
  const safeImageUrl = project ? sanitizeHttpUrl(project.imageUrl) : '';
  const imageSrc =
    safeImageUrl || (project?.imageUrl?.startsWith('data:image/') ? project.imageUrl : '');

  return (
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

              <div className="overflow-hidden rounded-2xl border border-[#E2E5E1] bg-white dark:border-[#222725] dark:bg-[#131618]">
                {imageSrc ? (
                  <img
                    src={imageSrc}
                    alt={project.title}
                    referrerPolicy="no-referrer"
                    className="h-auto max-h-80 w-full object-cover"
                  />
                ) : (
                  <ProjectBlueprintGraphic category={project.category} slug={project.slug} />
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
  );
}
