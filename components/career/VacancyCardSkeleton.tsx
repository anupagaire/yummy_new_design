export default function VacancyCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
      <div className="h-5 w-1/2 rounded bg-stone-200 dark:bg-stone-700" />
      <div className="mt-3 flex gap-2">
        <div className="h-6 w-16 rounded-full bg-stone-200 dark:bg-stone-700" />
        <div className="h-6 w-20 rounded-full bg-stone-200 dark:bg-stone-700" />
        <div className="h-6 w-24 rounded-full bg-stone-200 dark:bg-stone-700" />
      </div>
      <div className="mt-4 h-4 w-2/5 rounded bg-stone-200 dark:bg-stone-700" />
      <div className="mt-4 h-3 w-full rounded bg-stone-200 dark:bg-stone-700" />
      <div className="mt-2 h-3 w-5/6 rounded bg-stone-200 dark:bg-stone-700" />
      <div className="mt-5 flex items-center justify-between">
        <div className="h-3 w-32 rounded bg-stone-200 dark:bg-stone-700" />
        <div className="h-9 w-28 rounded-lg bg-stone-200 dark:bg-stone-700" />
      </div>
    </div>
  );
}