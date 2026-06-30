import { Globe2 } from "lucide-react";
import { getCountryCode, getInitials } from "@/lib/country-flags";

const sizeClasses = {
  sm: "h-4 w-5 text-[10px]",
  md: "h-6 w-8 text-xs",
  lg: "h-9 w-12 text-sm",
};

export function CountryFlag({
  teamName,
  size = "md",
  showFallback = true,
}: {
  teamName: string;
  size?: "sm" | "md" | "lg";
  showFallback?: boolean;
}) {
  const code = getCountryCode(teamName);
  const sizeClass = sizeClasses[size];
  const sharedClass =
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[4px] border border-white/20 bg-black/30 shadow-[0_6px_18px_rgba(0,0,0,0.28)]";

  if (code) {
    return (
      <span
        aria-label={`${teamName} flag`}
        role="img"
        className={`${sharedClass} ${sizeClass}`}
      >
        <span className={`fi fi-${code} h-full w-full`} aria-hidden />
      </span>
    );
  }

  if (!showFallback) {
    return null;
  }

  return (
    <span
      aria-label={`${teamName} flag unavailable`}
      role="img"
      className={`${sharedClass} ${sizeClass} gap-0.5 text-slate-200`}
    >
      {size === "sm" ? (
        <Globe2 className="size-3" aria-hidden />
      ) : (
        getInitials(teamName)
      )}
    </span>
  );
}
