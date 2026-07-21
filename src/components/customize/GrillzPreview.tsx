import { lazy, Suspense, useEffect, useState } from "react";

const GrillzScene = lazy(() => import("./GrillzScene"));

export function GrillzPreview() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="relative aspect-square w-full overflow-hidden bg-[#0a0a0a] ring-1 ring-border md:aspect-auto md:h-full">
      {mounted ? (
        <Suspense
          fallback={
            <div className="grid size-full place-items-center text-[10px] uppercase tracking-widest text-neutral-500">
              Loading studio…
            </div>
          }
        >
          <GrillzScene />
        </Suspense>
      ) : (
        <div className="grid size-full place-items-center text-[10px] uppercase tracking-widest text-neutral-500">
          Preparing preview…
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent p-4">
        <p className="text-[10px] uppercase tracking-widest text-neutral-500">
          Digital preview only. Final piece varies by impression, tooth structure, and jeweler review.
        </p>
      </div>
    </div>
  );
}
