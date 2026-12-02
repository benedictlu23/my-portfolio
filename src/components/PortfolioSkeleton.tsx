export function PortfolioSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading portfolio content" className="animate-pulse">
      {/* Hero Split Skeleton */}
      <section className="pt-7 pb-12 sm:py-12 lg:py-16">
        <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-between py-0.5 lg:col-span-6">
            <div>
              <div className="mb-5 h-3.5 w-60 max-w-full rounded-md bg-[#E4E7E2] dark:bg-[#1C211F]" />
              <div className="space-y-3">
                <div className="h-9 w-full rounded-xl bg-[#E4E7E2] dark:bg-[#1C211F] sm:h-11" />
                <div className="h-9 w-11/12 rounded-xl bg-[#E4E7E2] dark:bg-[#1C211F] sm:h-11" />
                <div className="h-9 w-3/4 rounded-xl bg-[#E4E7E2] dark:bg-[#1C211F] sm:h-11" />
              </div>
              <div className="mt-6 space-y-2.5">
                <div className="h-4 w-full rounded-md bg-[#E4E7E2]/80 dark:bg-[#1C211F]/80" />
                <div className="h-4 w-5/6 rounded-md bg-[#E4E7E2]/80 dark:bg-[#1C211F]/80" />
                <div className="h-4 w-2/3 rounded-md bg-[#E4E7E2]/80 dark:bg-[#1C211F]/80" />
              </div>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:flex sm:items-center sm:gap-3.5">
              <div className="h-11 w-full rounded-xl bg-[#D7DDD7] dark:bg-[#1F2925] sm:w-40" />
              <div className="h-11 w-full rounded-xl bg-[#E4E7E2] dark:bg-[#1C211F] sm:w-36" />
            </div>
          </div>

          <div className="min-h-[320px] rounded-3xl border border-[#E2E5E1] bg-[#ECEFE9] p-4 dark:border-[#222725] dark:bg-[#121615] sm:min-h-[440px] sm:p-6 lg:col-span-6 lg:min-h-[490px]">
            <div className="h-[270px] w-full rounded-2xl bg-[#DCE1DC] dark:bg-[#1A201E] sm:h-[380px] lg:h-full" />
          </div>
        </div>

        {/* Hairline Profile Index Skeleton */}
        <div className="mt-10 grid divide-y divide-[#E2E5E1] border-y border-[#E2E5E1] dark:divide-[#222725] dark:border-[#222725] md:mt-14 md:grid-cols-3 md:divide-x md:divide-y-0">
          {[0, 1, 2].map((col) => (
            <div
              key={col}
              className="space-y-3 py-5 md:py-6 md:px-8 first:md:pl-0 last:md:pr-0"
            >
              <div className="flex justify-between gap-4">
                <div className="h-3 w-24 rounded bg-[#E4E7E2] dark:bg-[#1C211F]" />
                <div className="h-3 w-16 rounded bg-[#E4E7E2] dark:bg-[#1C211F]" />
              </div>
              <div className="h-5 w-4/5 rounded-md bg-[#DCE1DC] dark:bg-[#1F2623]" />
              <div className="h-3.5 w-3/5 rounded bg-[#E4E7E2]/80 dark:bg-[#1C211F]/80" />
              <div className="pt-2">
                <div className="h-3.5 w-28 rounded bg-[#E4E7E2] dark:bg-[#1C211F]" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Projects Grid Skeleton */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="flex flex-col justify-between gap-5 pb-8 md:flex-row md:items-end">
          <div className="space-y-2.5">
            <div className="h-3 w-44 rounded bg-[#E4E7E2] dark:bg-[#1C211F]" />
            <div className="h-9 w-64 rounded-xl bg-[#DCE1DC] dark:bg-[#1F2623]" />
          </div>
          <div className="h-11 w-full max-w-sm rounded-xl bg-[#E4E7E2] dark:bg-[#1C211F]" />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {[0, 1].map((card) => (
            <div
              key={card}
              className="overflow-hidden rounded-2xl border border-[#E2E5E1] bg-white dark:border-[#222725] dark:bg-[#131618]"
            >
              <div className="h-44 w-full bg-[#E4E7E2] dark:bg-[#1C211F]" />
              <div className="space-y-3 p-6 sm:p-7">
                <div className="h-3 w-32 rounded bg-[#E4E7E2] dark:bg-[#1C211F]" />
                <div className="h-7 w-4/5 rounded-lg bg-[#DCE1DC] dark:bg-[#1F2623]" />
                <div className="h-4 w-full rounded bg-[#E4E7E2]/80 dark:bg-[#1C211F]/80" />
                <div className="h-4 w-3/4 rounded bg-[#E4E7E2]/80 dark:bg-[#1C211F]/80" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
