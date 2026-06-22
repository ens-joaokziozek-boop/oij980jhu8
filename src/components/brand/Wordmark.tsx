import { LogoMark } from "@/components/brand/LogoMark";
import { cn } from "@/lib/utils";

export function Wordmark({
  className,
  iconClassName = "h-7 w-7",
  textClassName = "text-xl",
  color,
  tight = false,
}: {
  className?: string;
  iconClassName?: string;
  textClassName?: string;
  color?: string;
  tight?: boolean;
}) {
  return (
    <div className={cn("flex items-center", tight ? "gap-1.5" : "gap-2.5", className)}>
      <LogoMark className={iconClassName} color={color} />
      <span
        className={cn("font-display font-bold tracking-tight", textClassName)}
        style={color ? { color } : undefined}
      >
        Comanda
      </span>
    </div>
  );
}
