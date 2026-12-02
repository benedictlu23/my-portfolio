import type { ReactNode } from 'react';

interface TechLogoItem {
  name: string;
  icon: ReactNode;
}

const TECH_LOGOS: TechLogoItem[] = [
  {
    name: 'Laravel',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 7.5L7.5 5l4.5 2.5v5L7.5 15 3 12.5v-5z" />
        <path d="M12 7.5L16.5 5 21 7.5v5L16.5 15 12 12.5" />
        <path d="M7.5 15l4.5 2.5 4.5-2.5" />
        <path d="M12 17.5V21l4.5-2.5v-3.5" />
      </svg>
    ),
  },
  {
    name: 'PHP',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <ellipse cx="12" cy="12" rx="10" ry="6.2" />
        <path d="M6.5 14V10h1.8a1.2 1.2 0 0 1 0 2.4H6.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11 14V9.5m0 2.2h2a1.1 1.1 0 0 1 1.1 1.1V14" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16.2 14V10H18a1.2 1.2 0 0 1 0 2.4h-1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    name: 'GitHub',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"
        />
      </svg>
    ),
  },
  {
    name: 'Livewire',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M13 3L4 14h7l-1 7 9-11h-7l1-7z" />
      </svg>
    ),
  },
  {
    name: 'Tailwind CSS',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M12 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.31.74 1.91 1.35.98 1 2.12 2.15 4.59 2.15 2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.31-.74-1.91-1.35C15.61 7.15 14.47 6 12 6zM7 12c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.31.74 1.91 1.35.98 1 2.12 2.15 4.59 2.15 2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.31-.74-1.91-1.35C10.61 13.15 9.47 12 7 12z" />
      </svg>
    ),
  },
  {
    name: 'JavaScript',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M10.5 10.5v4.5a1.5 1.5 0 0 1-3 0" strokeLinecap="round" />
        <path d="M16.5 11.2c-.3-.5-.9-.7-1.5-.7-.9 0-1.5.4-1.5 1.1 0 1.4 3.2.8 3.2 2.5 0 .9-.7 1.4-1.8 1.4-.8 0-1.5-.3-1.9-.9" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: 'MySQL',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <ellipse cx="12" cy="6" rx="7.5" ry="2.8" />
        <path d="M4.5 6v6c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V6" />
        <path d="M4.5 12v6c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-6" />
      </svg>
    ),
  },
  {
    name: 'Git',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="6" cy="6" r="2.2" />
        <circle cx="18" cy="8" r="2.2" />
        <circle cx="6" cy="18" r="2.2" />
        <path d="M6 8.2v7.6M8.2 6h4.2a3.6 3.6 0 0 1 3.6 3.6V5.8" />
      </svg>
    ),
  },
  {
    name: 'Android',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 13a7 7 0 0 1 14 0v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-5z" />
        <path d="M8.5 6.8L7 4.5M15.5 6.8L17 4.5" />
        <circle cx="9.5" cy="10.5" r="0.7" fill="currentColor" />
        <circle cx="14.5" cy="10.5" r="0.7" fill="currentColor" />
      </svg>
    ),
  },
  {
    name: 'HTML5',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 3h16l-1.5 15L12 21l-6.5-3L4 3z" />
        <path d="M8.5 8h7l-.3 3.2H9l.3 3.2L12 15.2l2.7-.8.2-2.2" />
      </svg>
    ),
  },
  {
    name: 'CSS3',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 3h16l-1.5 15L12 21l-6.5-3L4 3z" />
        <path d="M8.5 8h7l-.4 3.5h-4.5m4.5 0l-.3 3.3L12 15.6l-2.7-.8-.1-1.3" />
      </svg>
    ),
  },
];

export function TechLogoMarquee() {
  return (
    <div className="relative overflow-hidden border-b border-[#E2E5E1] py-5 dark:border-[#222725]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent dark:from-[#131618]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent dark:from-[#131618]"
      />

      <div className="animate-logo-marquee items-center">
        {[0, 1].map((dupIndex) => (
          <div
            key={`track-${dupIndex}`}
            aria-hidden={dupIndex === 1}
            className="flex shrink-0 items-center gap-10 pr-10"
          >
            {TECH_LOGOS.map((item) => (
              <div
                key={`${dupIndex}-${item.name}`}
                className="flex items-center gap-2.5 text-[#64748B] transition-colors duration-200 hover:text-[#1E4D3B] dark:text-[#94A3B8] dark:hover:text-[#34D399]"
              >
                {item.icon}
                <span className="font-mono text-xs font-medium whitespace-nowrap">
                  {item.name}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
