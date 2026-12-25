export default function Loading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Memuat halaman">
      <div className="h-28 rounded-2xl bg-slate-200/80" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="h-20 rounded-2xl bg-slate-200/80" />
        <div className="h-20 rounded-2xl bg-slate-200/80" />
        <div className="h-20 rounded-2xl bg-slate-200/80" />
        <div className="h-20 rounded-2xl bg-slate-200/80" />
      </div>
      <div className="h-56 rounded-2xl bg-slate-200/80" />
    </div>
  );
}
