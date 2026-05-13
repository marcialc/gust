import { cn } from "~/lib/utils";

export type DeployStatusValue = "queued" | "building" | "success" | "failed";

const STATUS_LABEL: Record<DeployStatusValue, string> = {
  queued: "Waiting in line",
  building: "Building",
  success: "Live",
  failed: "Failed",
};

const STATUS_STYLE: Record<DeployStatusValue, string> = {
  queued: "bg-muted text-muted-foreground",
  building: "bg-amber-100 text-amber-900",
  success: "bg-emerald-100 text-emerald-900",
  failed: "bg-red-100 text-red-900",
};

export function DeployStatus({
  status,
  className,
}: {
  status: DeployStatusValue;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        STATUS_STYLE[status],
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
