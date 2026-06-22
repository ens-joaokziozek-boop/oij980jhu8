import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { OrderStatus } from "@/types";

const STAGES: OrderStatus[] = ["received", "preparing", "ready", "delivered"];

export function OrderProgressTrack({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();

  if (status === "cancelled") {
    return (
      <p className="text-[12.5px] font-semibold text-danger">{t("orderStatus.cancelled")}</p>
    );
  }

  const currentIndex = STAGES.indexOf(status);
  const currentStage = STAGES[currentIndex];

  return (
    <div className="space-y-2">
      <div className="flex items-center">
        {STAGES.map((stage, i) => {
          const reached = i <= currentIndex;
          const isLast = i === STAGES.length - 1;
          return (
            <Fragment key={stage}>
              <span
                className={cn(
                  "h-[7px] w-[7px] shrink-0 rounded-full transition-colors duration-300",
                  reached ? "bg-brand" : "bg-line"
                )}
              />
              {!isLast && (
                <span
                  className={cn(
                    "h-px flex-1 transition-colors duration-300",
                    i < currentIndex ? "bg-brand" : "bg-line"
                  )}
                />
              )}
            </Fragment>
          );
        })}
      </div>
      <p className="text-[12.5px] font-semibold text-brand">
        {currentStage ? t(`orderStatus.${currentStage}`) : null}
      </p>
    </div>
  );
}
