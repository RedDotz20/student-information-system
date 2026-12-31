import { cn } from "cn";
import * as React from "react";
import { useFieldControl } from "@/components/field-context";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  const field = useFieldControl();
  return (
    <textarea
      {...field}
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-input/20 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/15 dark:disabled:bg-input/40 dark:aria-invalid:border-destructive dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-destructive dark:aria-invalid:focus-visible:ring-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
