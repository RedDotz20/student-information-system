import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { currentIdleState, recordActivity } from "./idle";
import { getSession } from "./session";

const activityEvents = ["pointerdown", "pointermove", "keydown", "wheel", "scroll"] as const;
const THROTTLE_MS = 5_000;

/** Warns, then signs out, when nobody has used the app in any tab for a while. */
export function IdleSignOut() {
  const [warning, setWarning] = useState(false);

  useEffect(() => {
    recordActivity();
    let recordedAt = Date.now();
    let signingOut = false;

    const check = () => {
      const state = currentIdleState();
      setWarning(state === "warning");
      if (state !== "idle" || signingOut) return;
      signingOut = true;
      // getSession drops an idle session; syncAuthWithRouter then clears data and redirects.
      void getSession().finally(() => {
        signingOut = false;
      });
    };
    const onActivity = () => {
      if (Math.abs(Date.now() - recordedAt) < THROTTLE_MS) return;
      // Past the warning, only the dialog's button counts as being back.
      if (currentIdleState() !== "active") return;
      recordedAt = Date.now();
      recordActivity();
    };

    // Timers pause while a computer sleeps, so also check as soon as the tab is seen again.
    const timer = setInterval(check, 1_000);
    document.addEventListener("visibilitychange", check);
    for (const event of activityEvents) {
      window.addEventListener(event, onActivity, { capture: true, passive: true });
    }
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      for (const event of activityEvents) {
        window.removeEventListener(event, onActivity, { capture: true });
      }
    };
  }, []);

  const stay = () => {
    // Too late if the limit passed while the computer slept: the next check signs out.
    if (currentIdleState() !== "idle") recordActivity();
    setWarning(false);
  };

  return (
    <AlertDialog open={warning} onOpenChange={(open) => !open && stay()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Still there?</AlertDialogTitle>
          <AlertDialogDescription>
            You'll be signed out within 2 minutes because the app hasn't been used. Changes you
            haven't saved will be lost.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={stay}>Stay signed in</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
