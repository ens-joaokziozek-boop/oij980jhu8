import { cn } from "@/lib/utils";

/**
 * Ícone de marca do produto — um ticket/comanda estilizado.
 * Construído com fillRule="evenodd" para que os furos de destacável
 * sejam transparência real (funciona sobre qualquer fundo: claro,
 * escuro, colorido — sem depender de combinar cor de background).
 */
export function LogoMark({ className, color = "currentColor" }: { className?: string; color?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        fill={color}
        d="
          M7,9 H25 A3,3 0 0 1 28,12 V20 A3,3 0 0 1 25,23 H7 A3,3 0 0 1 4,20 V12 A3,3 0 0 1 7,9 Z
          M16,9 m-3.1,0 a3.1,3.1 0 1,0 6.2,0 a3.1,3.1 0 1,0 -6.2,0
          M16,23 m-3.1,0 a3.1,3.1 0 1,0 6.2,0 a3.1,3.1 0 1,0 -6.2,0
        "
      />
      <line
        x1="16" y1="12.8" x2="16" y2="19.2"
        stroke={color === "currentColor" ? "currentColor" : "white"}
        strokeOpacity="0.35"
        strokeWidth="1.4"
        strokeDasharray="1.6 1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
