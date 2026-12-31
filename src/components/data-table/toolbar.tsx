import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { RotateCcw, Search, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type Suggestion = {
  /** Put into the search box when picked. */
  value: string;
  label: string;
  hint?: string;
};

/** Wraps the first case-insensitive match of any typed word in a highlighter mark. */
function Highlighted({ text, term }: { text: string; term: string }) {
  const words = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const lower = text.toLowerCase();
  const hit = words
    .map((w) => ({ at: lower.indexOf(w), len: w.length }))
    .filter((m) => m.at >= 0)
    .sort((a, b) => a.at - b.at)[0];
  if (!hit) return text;
  return (
    <>
      {text.slice(0, hit.at)}
      <mark className="rounded-sm bg-highlight px-0.5 text-highlight-foreground">
        {text.slice(hit.at, hit.at + hit.len)}
      </mark>
      {text.slice(hit.at + hit.len)}
    </>
  );
}

/**
 * Search box that writes to the URL 300 ms after typing stops. With `suggest`, it also shows
 * matching records from the server as a listbox (ARIA combobox pattern).
 */
export function SearchInput({
  value,
  onChange,
  label,
  placeholder,
  suggest,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  suggest?: { key: readonly unknown[]; fetch: (term: string) => Promise<Suggestion[]> };
}) {
  const [term, setTerm] = useState(value);
  const emitted = useRef(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [suggestTerm, setSuggestTerm] = useState("");
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setTimeout(() => setSuggestTerm(term.trim()), 200);
    return () => clearTimeout(id);
  }, [term]);

  const { data: suggestions = [], isFetching } = useQuery({
    queryKey: ["suggest", ...(suggest?.key ?? []), suggestTerm],
    queryFn: () => (suggest ? suggest.fetch(suggestTerm) : []),
    enabled: suggest !== undefined && open && suggestTerm.length > 0,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  const showList = open && term.trim().length > 0 && suggest !== undefined;

  const pick = (s: Suggestion) => {
    setTerm(s.value);
    emitted.current = s.value;
    onChange(s.value);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showList) {
      if (e.key === "ArrowDown" && suggest && term.trim()) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) =>
        suggestions.length === 0 ? -1 : (i + step + suggestions.length) % suggestions.length,
      );
    } else if (e.key === "Enter" && active >= 0 && suggestions[active]) {
      e.preventDefault();
      pick(suggestions[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  // Follow outside changes (back button, "Reset filters") without clobbering what's being typed.
  // Compared trimmed: the URL drops trailing spaces, which must not erase the space just typed.
  useEffect(() => {
    if (value.trim() !== emitted.current.trim()) {
      emitted.current = value;
      setTerm(value);
    }
  }, [value]);

  useEffect(() => {
    if (term === emitted.current) return;
    const id = setTimeout(() => {
      emitted.current = term;
      onChange(term);
    }, 300);
    return () => clearTimeout(id);
  }, [term, onChange]);

  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={input}
        type="search"
        role={suggest ? "combobox" : undefined}
        aria-label={label}
        aria-autocomplete={suggest ? "list" : undefined}
        aria-expanded={suggest ? showList : undefined}
        aria-controls={suggest ? listId : undefined}
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        className="bg-card pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
        value={term}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      {term && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Clear search"
          className="absolute top-1/2 right-1.5 -translate-y-1/2"
          onClick={() => {
            setTerm("");
            setOpen(false);
            input.current?.focus();
          }}
        >
          <X />
        </Button>
      )}
      {suggest && (
        <p role="status" className="sr-only">
          {showList &&
            !isFetching &&
            suggestTerm === term.trim() &&
            (suggestions.length === 0
              ? "No matches"
              : `${suggestions.length} suggestion${suggestions.length === 1 ? "" : "s"}`)}
        </p>
      )}
      {showList && (
        <div
          id={listId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute top-full right-0 left-0 z-50 mt-1 max-h-80 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
        >
          {suggestions.length === 0 ? (
            <p className="px-2 py-2 text-muted-foreground text-sm">
              {isFetching || suggestTerm !== term.trim() ? "Searching…" : "No matches"}
            </p>
          ) : (
            suggestions.map((s, i) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the combobox input handles arrow keys and Enter for these options (aria-activedescendant).
              <div
                key={`${s.value}-${s.hint ?? ""}`}
                id={`${listId}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === active}
                // Keep focus in the input so blur doesn't close the list before the pick.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
                onMouseEnter={() => setActive(i)}
                className="flex cursor-pointer items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-sm aria-selected:bg-accent aria-selected:text-accent-foreground"
              >
                <span className="truncate">
                  <Highlighted text={s.label} term={term} />
                </span>
                {s.hint && <span className="shrink-0 text-muted-foreground text-xs">{s.hint}</span>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const ALL = "__all__";

export type FilterOption = { value: string; label: string };

/**
 * A labelled single-choice filter. `undefined` means "no filter", shown as `allLabel`, or as the
 * `fallback` option when the list has a default other than "all".
 */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
  allLabel = "All",
  fallback,
  disabled,
}: {
  label: string;
  value: string | undefined;
  options: readonly FilterOption[];
  onChange: (value: string | undefined) => void;
  allLabel?: string;
  fallback?: string;
  disabled?: boolean;
}) {
  const empty = fallback ?? ALL;
  const id = useId();
  return (
    <Select
      value={value ?? empty}
      disabled={disabled}
      onValueChange={(v) => onChange(v === empty ? undefined : v)}
    >
      {/* Named by the visible label and current value, e.g. "Grade Grade 7". */}
      <SelectTrigger
        aria-labelledby={`${id}-label ${id}-value`}
        data-active={value !== undefined || undefined}
        className="bg-card data-active:border-primary/60 data-active:bg-primary/5"
      >
        <span id={`${id}-label`} className="text-muted-foreground">
          {label}
        </span>
        <SelectValue id={`${id}-value`} />
      </SelectTrigger>
      <SelectContent>
        {fallback === undefined && <SelectItem value={ALL}>{allLabel}</SelectItem>}
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const toOptions = (labels: Record<string, string>): FilterOption[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

/** Clears the search and every filter. Always shown next to the search so its place never moves. */
export function ResetFilters({ onReset, disabled }: { onReset: () => void; disabled: boolean }) {
  return (
    <Button variant="outline" className="bg-card" onClick={onReset} disabled={disabled}>
      <RotateCcw />
      Reset filters
    </Button>
  );
}
