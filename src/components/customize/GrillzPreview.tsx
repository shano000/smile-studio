import { lazy, Suspense, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

const GrillzScene = lazy(() => import("./GrillzScene"));

export function GrillzPreview() {
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="relative aspect-square w-full overflow-hidden bg-[#0a0a0a] rounded-3xl ring-1 ring-border md:aspect-auto md:h-full">
      {mounted ? (
        <Suspense
          fallback={
            <div className="grid size-full place-items-center text-[10px] uppercase tracking-widest text-neutral-500">
              {t("common.loading")}
            </div>
          }
        >
          <GrillzScene />
        </Suspense>
      ) : (
        <div className="grid size-full place-items-center text-[10px] uppercase tracking-widest text-neutral-500">
          {t("common.loading")}
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent p-4">
        <p className="text-[10px] uppercase tracking-widest text-neutral-500">
          {t("custom.tapTeeth")} {t("custom.previewNote")}
        </p>
      </div>
    </div>
  );
}
