import { Skeleton } from "@/components/ui/skeleton";

export default function ChatSkeleton() {
  return (
    <main className="flex min-h-screen flex-col bg-neutral-50 dark:bg-neutral-950">
      {/* Header skeleton */}
      <header className="flex h-16 items-center gap-3 border-b px-6">
        <Skeleton className="h-9 w-9 rounded-xl" />

        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-40" />
        </div>
      </header>

      {/* Chat content skeleton */}
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-end gap-8 px-4 py-8 sm:px-6">
        {/* User message */}
        <div className="flex justify-end">
          <Skeleton className="h-16 w-2/3 rounded-2xl" />
        </div>

        {/* Assistant message */}
        <div className="flex items-start gap-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />

          <div className="flex-1 space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>

        {/* Composer */}
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="mx-auto h-3 w-48" />
        </div>
      </section>
    </main>
  );
}