import type { DocumentType } from "@/features/documents/schema";
import { type Cell, text } from "./normalize";

export type ParsedDocument = {
  type: DocumentType;
  status: "submitted" | "missing";
  copy: "original" | "photocopy" | null;
  for_grade: number | null;
  notes: string | null;
};

// Order matters: SF10 before SF9, and the specific names before the short codes.
const typePatterns: [RegExp, DocumentType][] = [
  [/\b(?:SF|FS)\s*10|FORM\s*137/, "sf10"],
  [/\bSF\s*9|FORM\s*138|REPORT\s*CARD|TERM\s*GRADE/, "sf9"],
  [/\bPSA\b|\bBC\b|BIRTH/, "psa_birth_certificate"],
  [/\bGM\b|GOOD\s*MORAL/, "good_moral"],
  [/DEV/, "developmental_assessment"],
  [/BEHAVIO/, "behavioral_report"],
  [/DIPLOMA/, "diploma"],
  [/\b2X2\b|\bID\b|PICTURE/, "id_photo"],
];

const copyPattern = /ZEROX|X?EROX|PHOTO\s*COPY|COPY|ORIG(?:INAL)?\.?/;
const gradePattern = /(?:\bG\s*[-_]?\s*(\d{1,2})\b|\((?:G\s*)?(\d{1,2})\)|[-_]G(\d{1,2})\b)/;

function forGrade(token: string): number | null {
  if (/SF\s*10\s*K\b|KINDER/.test(token)) return 0;
  // Drop the form number itself ("SF10", "SF9") so its digits are not read as a grade.
  const match = gradePattern.exec(token.replace(/\b(?:SF|FS)\s*\d+/, ""));
  const grade = Number(match?.[1] ?? match?.[2] ?? match?.[3] ?? Number.NaN);
  return grade >= 1 && grade <= 12 ? grade : null;
}

/**
 * Read a free-text documents cell such as "PSA/SF9-XEROX/SF10-G6" into one entry per
 * document. Unrecognised parts are returned separately so the import can warn about them.
 */
export function parseDocuments(cell: Cell, status: ParsedDocument["status"]) {
  const documents: ParsedDocument[] = [];
  const unknown: string[] = [];
  const raw = text(cell)?.toUpperCase();
  if (!raw || /^NO(NE| REQUIREMENTS?)\b/.test(raw)) return { documents, unknown };

  for (const part of raw.split("/")) {
    const token = part.trim();
    if (!token) continue;
    const type = typePatterns.find(([pattern]) => pattern.test(token))?.[1];
    if (!type) {
      unknown.push(token);
      continue;
    }
    const copyMatch = copyPattern.exec(token)?.[0];
    const doc: ParsedDocument = {
      type,
      status,
      copy: copyMatch ? (copyMatch.startsWith("ORIG") ? "original" : "photocopy") : null,
      for_grade: forGrade(token),
      notes: null,
    };
    // Keep the registrar's wording when it says more than type, copy and grade ("3RD QUAR.").
    // The first replace drops words that only restate the document name, as spelled in the workbook.
    const leftover = token
      .replace(/\b(?:DEV|ASS|BEHAV|REPORT|CARD|KINDER|COPY|CERT)[A-Z'.]*/g, "")
      .replace(typePatterns.find(([, t]) => t === type)?.[0] ?? "", "")
      .replace(new RegExp(copyPattern, "g"), "")
      .replace(/\b(?:SF|FS)\s*\d+K?|\bG\s*[-_]?\s*\d{1,2}\b|\(\s*G?\s*\d{1,2}\s*\)/g, "")
      .replace(/[^A-Z0-9]/g, "");
    if (leftover.length >= 3) doc.notes = part.trim();
    if (!documents.some((d) => d.type === doc.type && d.for_grade === doc.for_grade)) {
      documents.push(doc);
    }
  }
  return { documents, unknown };
}
