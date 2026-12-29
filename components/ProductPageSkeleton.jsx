export default function ProductPageSkeleton() {
  return (
    <div className="animate-pulse bg-white" role="status" aria-live="polite" aria-label="Loading product">
      <div>
        <div className="bg-[#f5f5f5]">
          <div className="storefront-navbar-inner py-3">
            <div className="flex flex-nowrap items-center gap-2 overflow-hidden">
              <div className="h-3.5 w-12 rounded bg-slate-300" />
              <div className="h-3.5 w-3 rounded bg-slate-200" />
              <div className="h-3.5 w-20 rounded bg-slate-300" />
              <div className="h-3.5 w-3 rounded bg-slate-200" />
              <div className="h-3.5 w-28 rounded bg-slate-300 sm:w-40" />
              <div className="h-3.5 w-3 rounded bg-slate-200" />
              <div className="h-3.5 min-w-0 flex-1 rounded bg-slate-300" />
            </div>
          </div>
        </div>
      </div>

      <div className="storefront-navbar-inner pt-0 pb-6 lg:py-6">
        <div className="grid grid-cols-1 items-start gap-0 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.92fr)_minmax(190px,0.68fr)] lg:items-stretch lg:gap-x-4">
          <div className="min-w-0 lg:self-stretch">
          <div className="space-y-3 lg:sticky lg:top-24 lg:space-y-4">
            <div className="hidden w-full min-w-0 lg:flex lg:items-stretch lg:gap-2">
              <div className="flex w-[52px] shrink-0 flex-col gap-1.5 xl:w-[60px]">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-[44px] w-[44px] rounded bg-slate-200 xl:h-[48px] xl:w-[48px]" />
                ))}
              </div>
              <div className="aspect-square min-w-0 flex-1 rounded bg-slate-200" style={{ width: 'min(100%, calc(100dvh - 8.5rem))' }} />
            </div>
            <div className="lg:hidden">
              <div className="aspect-square w-full max-w-full rounded-none bg-slate-200 sm:rounded-lg" style={{ width: 'min(100%, 72dvh)' }} />
            </div>
          </div>
          </div>

          <div className="mt-4 min-w-0 space-y-4 lg:mt-0">
            <div className="h-4 w-28 rounded bg-slate-100" />
            <div className="space-y-2">
              <div className="h-7 w-full rounded bg-slate-200 sm:h-8" />
              <div className="h-7 w-4/5 rounded bg-slate-200 sm:hidden" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-4 w-8 rounded bg-slate-200" />
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-4 w-4 rounded bg-slate-100" />
                ))}
              </div>
              <div className="h-4 w-24 rounded bg-slate-100" />
            </div>
            <div className="flex flex-wrap items-end gap-3 lg:hidden">
              <div className="h-10 w-28 rounded bg-slate-200" />
              <div className="h-5 w-20 rounded bg-slate-100" />
              <div className="h-6 w-16 rounded-full bg-rose-100" />
            </div>
            <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="h-4 w-28 rounded bg-slate-200" />
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-11/12 rounded bg-slate-100" />
              <div className="h-3 w-4/5 rounded bg-slate-100" />
            </div>
            <div className="hidden space-y-2 lg:block">
              <div className="h-4 w-24 rounded bg-slate-200" />
              <div className="h-10 w-full rounded bg-slate-100" />
              <div className="h-10 w-full rounded bg-slate-100" />
            </div>
          </div>

          <div className="hidden lg:block">
            <div className="w-full space-y-3 rounded-xl border border-slate-200 p-3 lg:p-4">
              <div className="h-8 w-32 rounded bg-slate-200" />
              <div className="h-10 w-full rounded bg-slate-100" />
              <div className="h-11 w-full rounded-lg bg-slate-200" />
              <div className="h-11 w-full rounded-lg bg-slate-200" />
              <div className="h-10 w-full rounded bg-slate-100" />
            </div>
          </div>
        </div>

        <div className="mt-8 space-y-3 lg:mt-10">
          <div className="h-6 w-40 rounded bg-slate-200" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="overflow-hidden rounded border border-slate-100 bg-white">
                <div className="aspect-square w-full bg-slate-200" />
                <div className="space-y-2 p-3">
                  <div className="h-3 w-4/5 rounded bg-slate-100" />
                  <div className="h-4 w-1/2 rounded bg-slate-200" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
