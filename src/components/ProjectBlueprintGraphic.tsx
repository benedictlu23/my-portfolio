import type { ProjectCategory } from '../types/portfolio';

interface ProjectBlueprintGraphicProps {
  category: ProjectCategory;
  slug: string;
}

export function ProjectBlueprintGraphic({ category, slug }: ProjectBlueprintGraphicProps) {
  if (slug.includes('vb6') || category === 'Systems & ERP') {
    return (
      <div className="relative flex h-44 w-full items-center justify-center overflow-hidden bg-[#EEF1EE] px-6 dark:bg-[#121615]">
        <svg
          viewBox="0 0 360 140"
          className="h-full w-full max-w-[340px] text-[#1E4D3B] dark:text-[#34D399]"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <pattern id={`grid-${slug}`} width="18" height="18" patternUnits="userSpaceOnUse">
              <path
                d="M 18 0 L 0 0 0 18"
                stroke="currentColor"
                strokeOpacity="0.09"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="360" height="140" fill={`url(#grid-${slug})`} />
          {/* Legacy desktop node */}
          <rect
            x="24"
            y="42"
            width="86"
            height="56"
            rx="8"
            className="fill-white stroke-[#CBD5E1] dark:fill-[#1A201E] dark:stroke-[#2A332F]"
            strokeWidth="1.25"
          />
          <rect x="34" y="54" width="38" height="6" rx="2" fill="currentColor" fillOpacity="0.35" />
          <rect x="34" y="66" width="64" height="5" rx="2" fill="currentColor" fillOpacity="0.15" />
          <rect x="34" y="76" width="52" height="5" rx="2" fill="currentColor" fillOpacity="0.15" />

          {/* Connector lines */}
          <path
            d="M 110 70 L 146 70"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <polygon points="146,66 154,70 146,74" fill="currentColor" />

          {/* Web ERP Hub */}
          <rect
            x="156"
            y="26"
            width="92"
            height="88"
            rx="10"
            className="fill-white stroke-current dark:fill-[#1A201E]"
            strokeWidth="1.5"
          />
          <rect x="168" y="38" width="68" height="10" rx="3" fill="currentColor" fillOpacity="0.2" />
          <rect x="168" y="56" width="68" height="14" rx="4" fill="currentColor" fillOpacity="0.85" />
          <rect x="168" y="76" width="32" height="24" rx="4" fill="currentColor" fillOpacity="0.14" />
          <rect x="204" y="76" width="32" height="24" rx="4" fill="currentColor" fillOpacity="0.14" />

          {/* Branch endpoints */}
          <path d="M 248 50 L 274 42" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.25" />
          <path d="M 248 70 L 274 70" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.25" />
          <path d="M 248 90 L 274 98" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.25" />

          <rect x="276" y="30" width="60" height="20" rx="5" className="fill-white stroke-[#CBD5E1] dark:fill-[#1A201E] dark:stroke-[#2A332F]" strokeWidth="1.2" />
          <rect x="276" y="60" width="60" height="20" rx="5" className="fill-white stroke-[#CBD5E1] dark:fill-[#1A201E] dark:stroke-[#2A332F]" strokeWidth="1.2" />
          <rect x="276" y="90" width="60" height="20" rx="5" className="fill-white stroke-[#CBD5E1] dark:fill-[#1A201E] dark:stroke-[#2A332F]" strokeWidth="1.2" />
        </svg>
      </div>
    );
  }

  if (category === 'Full-Stack Web') {
    return (
      <div className="relative flex h-44 w-full items-center justify-center overflow-hidden bg-[#EEF1EE] px-6 dark:bg-[#121615]">
        <svg
          viewBox="0 0 360 140"
          className="h-full w-full max-w-[340px] text-[#1E4D3B] dark:text-[#34D399]"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <pattern id={`grid-${slug}`} width="18" height="18" patternUnits="userSpaceOnUse">
              <path
                d="M 18 0 L 0 0 0 18"
                stroke="currentColor"
                strokeOpacity="0.09"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="360" height="140" fill={`url(#grid-${slug})`} />

          {/* Booking browser canvas */}
          <rect
            x="32"
            y="22"
            width="210"
            height="96"
            rx="10"
            className="fill-white stroke-[#CBD5E1] dark:fill-[#1A201E] dark:stroke-[#2A332F]"
            strokeWidth="1.25"
          />
          <line x1="32" y1="42" x2="242" y2="42" className="stroke-[#E2E8F0] dark:stroke-[#2A332F]" />
          <rect x="46" y="54" width="54" height="22" rx="4" fill="currentColor" fillOpacity="0.85" />
          <rect x="108" y="54" width="54" height="22" rx="4" fill="currentColor" fillOpacity="0.16" />
          <rect x="170" y="54" width="58" height="22" rx="4" fill="currentColor" fillOpacity="0.16" />
          <rect x="46" y="84" width="116" height="20" rx="4" fill="currentColor" fillOpacity="0.12" />
          <rect x="170" y="84" width="58" height="20" rx="4" fill="currentColor" fillOpacity="0.35" />

          {/* QR / Real-time card */}
          <rect
            x="258"
            y="34"
            width="72"
            height="72"
            rx="10"
            className="fill-white stroke-current dark:fill-[#1A201E]"
            strokeWidth="1.5"
          />
          <rect x="272" y="48" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <rect x="298" y="48" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <rect x="272" y="74" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <rect x="298" y="74" width="18" height="18" rx="3" fill="currentColor" fillOpacity="0.8" />
        </svg>
      </div>
    );
  }

  return (
    <div className="relative flex h-44 w-full items-center justify-center overflow-hidden bg-[#EEF1EE] px-6 dark:bg-[#121615]">
      <svg
        viewBox="0 0 360 140"
        className="h-full w-full max-w-[340px] text-[#1E4D3B] dark:text-[#34D399]"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <pattern id={`grid-${slug}`} width="18" height="18" patternUnits="userSpaceOnUse">
            <path
              d="M 18 0 L 0 0 0 18"
              stroke="currentColor"
              strokeOpacity="0.09"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="360" height="140" fill={`url(#grid-${slug})`} />

        {/* Multi-tenant SaaS columns */}
        <rect
          x="36"
          y="28"
          width="84"
          height="84"
          rx="10"
          className="fill-white stroke-[#CBD5E1] dark:fill-[#1A201E] dark:stroke-[#2A332F]"
          strokeWidth="1.25"
        />
        <rect x="48" y="42" width="60" height="8" rx="3" fill="currentColor" fillOpacity="0.7" />
        <rect x="48" y="58" width="60" height="18" rx="4" fill="currentColor" fillOpacity="0.14" />
        <rect x="48" y="82" width="42" height="16" rx="4" fill="currentColor" fillOpacity="0.22" />

        <rect
          x="138"
          y="20"
          width="84"
          height="100"
          rx="10"
          className="fill-white stroke-current dark:fill-[#1A201E]"
          strokeWidth="1.5"
        />
        <rect x="150" y="34" width="60" height="10" rx="3" fill="currentColor" fillOpacity="0.9" />
        <rect x="150" y="52" width="60" height="24" rx="4" fill="currentColor" fillOpacity="0.16" />
        <rect x="150" y="84" width="60" height="22" rx="4" fill="currentColor" fillOpacity="0.25" />

        <rect
          x="240"
          y="28"
          width="84"
          height="84"
          rx="10"
          className="fill-white stroke-[#CBD5E1] dark:fill-[#1A201E] dark:stroke-[#2A332F]"
          strokeWidth="1.25"
        />
        <rect x="252" y="42" width="60" height="8" rx="3" fill="currentColor" fillOpacity="0.7" />
        <rect x="252" y="58" width="60" height="18" rx="4" fill="currentColor" fillOpacity="0.14" />
        <rect x="252" y="82" width="48" height="16" rx="4" fill="currentColor" fillOpacity="0.22" />
      </svg>
    </div>
  );
}
