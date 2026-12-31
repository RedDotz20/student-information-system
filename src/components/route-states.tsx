import { type ErrorComponentProps, Link, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function DefaultPending() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function DefaultError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div role="alert" className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h1 className="font-semibold text-xl">Something went wrong</h1>
      <p className="text-sm">
        This page could not be loaded. Check your internet connection, then try again.
      </p>
      <p className="break-words text-muted-foreground text-sm">
        Details: {error instanceof Error ? error.message : String(error)}
      </p>
      <Button
        onClick={() => {
          reset();
          void router.invalidate();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

export function DefaultNotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h1 className="font-semibold text-xl">Not found</h1>
      <p className="text-muted-foreground text-sm">
        The page or record you requested doesn't exist.
      </p>
      <Button asChild variant="outline">
        <Link to="/">Back to dashboard</Link>
      </Button>
    </div>
  );
}
