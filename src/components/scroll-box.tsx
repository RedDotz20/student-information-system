import { type ReactNode, useEffect, useRef, useState } from "react";

/**
 * Scrolls wide content sideways. While it overflows, the box is a labelled tab stop, so the
 * keyboard can scroll it as well.
 */
export function ScrollBox({ label, children }: { label?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setScrolls(box.scrollWidth > box.clientWidth));
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-slot="table-container"
      className="relative w-full overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset print:overflow-visible"
      {...(scrolls && {
        tabIndex: 0,
        role: "group",
        "aria-label": label ? `${label}, scrollable` : "Scrollable table",
      })}
    >
      {children}
    </div>
  );
}
