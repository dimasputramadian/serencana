import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface SpinnerProps extends React.SVGAttributes<SVGSVGElement> {
  label?: string;
}

export function Spinner({
  className,
  label = "Memuat…",
  ...props
}: SpinnerProps) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center">
      <Loader2
        aria-hidden="true"
        className={cn("h-4 w-4 animate-spin text-primary", className)}
        {...props}
      />
    </span>
  );
}
