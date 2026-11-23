import { type Cell, type Parsed, text } from "./normalize";

export type Subsidy = {
  subsidy: "esc" | "shs_vp";
  subsidy_status: "grantee" | "applicant" | "for_verification" | "qvr" | "not_qualified";
  subsidy_origin: "private" | "public" | null;
};

/**
 * The Remarks column mixes subsidy notes with other tags: "ESC-Private", "VMS-Public",
 * "not ESC", "ESC-verify", "For QVR", "STEM-SHS-VP". ESC is for Grades 7-10 and the
 * SHS voucher (VMS / SHS-VP / QVR) for Grades 11-12.
 */
export function parseSubsidy(cell: Cell, grade: number | null): Parsed<Subsidy> {
  const raw = text(cell)?.toUpperCase();
  if (!raw) return { value: null };
  const subsidy = /\bESC\b/.test(raw) ? "esc" : /VMS|SHS-?VP|QVR/.test(raw) ? "shs_vp" : null;
  if (!subsidy) return { value: null };

  const fits = grade !== null && (subsidy === "esc" ? grade >= 7 && grade <= 10 : grade >= 11);
  if (!fits) {
    return {
      value: null,
      issue: `Remarks "${text(cell)}" names a subsidy this level cannot have; not imported`,
    };
  }
  return {
    value: {
      subsidy,
      subsidy_status: /\bNOT\b/.test(raw)
        ? "not_qualified"
        : /QVR/.test(raw)
          ? "qvr"
          : /VERIF/.test(raw)
            ? "for_verification"
            : "grantee",
      subsidy_origin: /PRIVATE/.test(raw) ? "private" : /PUBLIC/.test(raw) ? "public" : null,
    },
  };
}
