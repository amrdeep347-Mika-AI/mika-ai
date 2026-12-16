export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#050b18] px-4 py-6 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-12 w-full animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
        <div className="flex flex-col gap-6 lg:flex-row">
          <div className="hidden h-96 w-60 shrink-0 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60 lg:block" />
          <div className="flex-1 space-y-6">
            <div className="h-52 w-full animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="h-56 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60 lg:col-span-5" />
              <div className="h-56 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60 lg:col-span-7" />
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
              <div className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
              <div className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
