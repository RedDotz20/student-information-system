import { cn } from "cn";
import * as React from "react";
import { useFieldControl } from "@/components/field-context";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const field = useFieldControl();
  return (
    <input
      {...field}
      type={type}
      data-slot="input"
      className={cn(
        "h-8 pointer-coarse:min-h-11 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/20 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/15 dark:disabled:bg-input/40 dark:aria-invalid:border-destructive dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-destructive dark:aria-invalid:focus-visible:ring-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
