interface CartoonBotBackdropProps {
  isHovered?: boolean;
}

export function CartoonBotBackdrop({ isHovered = false }: CartoonBotBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Subtle Architectural Studio Paper Dot Matrix */}
      <div
        className="absolute inset-0 text-[#1E4D3B]/14 dark:text-[#34D399]/10"
        style={{
          backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />
      <div
        className="absolute inset-0 opacity-70 dark:opacity-80"
        style={{
          backgroundImage:
            'radial-gradient(circle at 82% 16%, rgba(30, 77, 59, 0.12), transparent 48%)',
        }}
      />

      {/* Playful Cartoon Bot Head Peeking in Upper-Right Studio Margin */}
      <div
        className={`absolute top-1.5 right-2.5 transition-transform duration-300 ease-out sm:top-2.5 sm:right-4 ${
          isHovered ? '-translate-y-1.5 scale-105' : 'translate-y-0 scale-100'
        }`}
      >
        <div className="animate-bot-float relative flex flex-col items-center">
          {/* Spring Antenna */}
          <div className="animate-bot-antenna flex flex-col items-center">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-[#1E4D3B] bg-[#34D399] dark:border-[#0B0D0E] sm:h-3 sm:w-3" />
            <span className="-mt-0.5 h-2 w-0.5 rounded-full bg-[#1E4D3B] dark:bg-[#34D399] sm:h-2.5 sm:w-1" />
          </div>

          {/* Bot Head + Ear Pods */}
          <div className="relative -mt-0.5 flex items-center">
            <span className="-mr-1 h-4 w-1.5 rounded-l-full bg-[#1E4D3B] dark:bg-[#10B981] sm:-mr-1.5 sm:h-5 sm:w-2" />

            {/* Crisp Matte Helmet */}
            <div className="relative flex h-[56px] w-[74px] flex-col items-center justify-start rounded-[18px] border-[2.5px] border-[#1E4D3B] bg-white pt-1.5 shadow-[0_10px_22px_-10px_rgba(17,19,21,0.3)] dark:border-[#34D399] dark:bg-[#1A2320] dark:shadow-[0_12px_24px_-10px_rgba(0,0,0,0.7)] sm:h-[68px] sm:w-[88px] sm:rounded-[22px] sm:border-[3px] sm:pt-2">
              <span className="mb-1 h-0.5 w-6 rounded-full bg-[#1E4D3B]/15 dark:bg-[#34D399]/30 sm:h-1 sm:w-7" />

              {/* Dark Visor Face */}
              <div className="relative flex h-[38px] w-[60px] flex-col items-center justify-center rounded-[12px] border border-[#1E4D3B]/45 bg-[#101815] px-1.5 pt-0.5 sm:h-[46px] sm:w-[72px] sm:rounded-[14px] sm:px-2">
                {/* Smooth Centered Blinking Eyes */}
                <div className="flex items-center justify-center gap-3 sm:gap-3.5">
                  <div className="animate-bot-blink relative h-3 w-2.5 rounded-full bg-[#34D399] sm:h-3.5 sm:w-3">
                    <span className="absolute top-0.5 left-0.5 h-1 w-1 rounded-full bg-white/95" />
                  </div>
                  <div className="animate-bot-blink relative h-3 w-2.5 rounded-full bg-[#34D399] sm:h-3.5 sm:w-3">
                    <span className="absolute top-0.5 left-0.5 h-1 w-1 rounded-full bg-white/95" />
                  </div>
                </div>

                {/* Cheek Tint & Smile */}
                <div className="mt-1 flex w-full items-center justify-between px-1">
                  <span className="h-1 w-1.5 rounded-full bg-rose-400/60 sm:h-1.5 sm:w-2" />
                  <svg viewBox="0 0 24 10" className="h-2 w-4" fill="none">
                    <path
                      d={isHovered ? 'M4 2 Q12 10 20 2' : 'M5 3 Q12 8.5 19 3'}
                      stroke="#6EE7B7"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="h-1 w-1.5 rounded-full bg-rose-400/60 sm:h-1.5 sm:w-2" />
                </div>
              </div>
            </div>

            <span className="-ml-1 h-4 w-1.5 rounded-r-full bg-[#1E4D3B] dark:bg-[#10B981] sm:-ml-1.5 sm:h-5 sm:w-2" />
          </div>
        </div>
      </div>
    </div>
  );
}
