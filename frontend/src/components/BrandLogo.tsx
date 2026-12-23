import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={cn("h-8 w-8 shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path
        d="M32 13L46 37L38 49H26L18 37L32 13Z"
        className="stroke-primary-foreground"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M32 13V33"
        stroke="#818CF8"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="36" r="3.2" fill="#818CF8" />
      <path
        d="M49 14L50.5 17.5L54 19L50.5 20.5L49 24L47.5 20.5L44 19L47.5 17.5L49 14Z"
        fill="#818CF8"
      />
    </svg>
  );
}
