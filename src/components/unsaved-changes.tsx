import { useBlocker } from "@tanstack/react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { currentIdleState } from "@/features/auth/idle";

/**
 * While `dirty`, asks before a link, the back button or a URL-held choice (section, quarter, tab)
 * drops what was typed. Closing the tab shows the browser's own warning. Never holds back the idle
 * sign-out: records would stay on an unattended screen.
 */
export function UnsavedChanges({ dirty }: { dirty: boolean }) {
  const { status, proceed, reset } = useBlocker({
    shouldBlockFn: () => dirty && currentIdleState() !== "idle",
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });
  return (
    <AlertDialog open={status === "blocked"} onOpenChange={(open) => !open && reset?.()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>The changes you made here will be lost.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => proceed?.()}>
            Leave
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
