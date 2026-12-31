import { ScrollBox } from "@/components/scroll-box";
import type { SchoolProfile } from "@/features/school-profile/api";
import { listName } from "@/features/sections/class-list";
import { ageFrom, sexes } from "@/features/students/schema";
import { gradeLabel, strands } from "@/lib/grade-levels";
import type { SectionRecord, Subject } from "./api";
import { generalAverage, type LearningArea, learningAreas, quartersOf } from "./compute";
import { coreValues, monthLabel } from "./schema";

const cell = "border border-foreground px-1 py-0.5 print:border-black";
const num = `${cell} text-center tabular-nums`;

type Learner = SectionRecord & { student: NonNullable<SectionRecord["student"]> };

function AreaRows({ areas, quarters }: { areas: LearningArea[]; quarters: number[] }) {
  return areas.flatMap((a) => [
    <tr key={a.subject.id}>
      <td className={cell}>{a.subject.name}</td>
      {quarters.map((q) => (
        <td key={q} className={num}>
          {a.quarterly[q - 1] ?? ""}
        </td>
      ))}
      <td className={num}>{a.final ?? ""}</td>
      <td className={`${cell} text-center`}>{a.remarks ?? ""}</td>
    </tr>,
    ...a.components.map((c) => (
      <tr key={c.subject.id}>
        <td className={`${cell} pl-5`}>{c.subject.name}</td>
        {quarters.map((q) => (
          <td key={q} className={num}>
            {c.quarterly[q - 1] ?? ""}
          </td>
        ))}
        <td className={num}>{c.final ?? ""}</td>
        <td className={cell} />
      </tr>
    )),
  ]);
}

function LearningAreasTable({
  title,
  areas,
  quarters,
  average,
}: {
  title?: string;
  areas: LearningArea[];
  quarters: number[];
  average: number | null;
}) {
  return (
    <ScrollBox label="Report card table">
      <table className="w-full border-collapse text-xs">
        {title && <caption className="mb-1 text-left font-semibold">{title}</caption>}
        <thead>
          <tr>
            <th className={`${cell} text-left`}>Learning areas</th>
            {quarters.map((q) => (
              <th key={q} className={`${cell} w-10`}>
                Q{q}
              </th>
            ))}
            <th className={`${cell} w-12`}>Final grade</th>
            <th className={`${cell} w-16`}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          <AreaRows areas={areas} quarters={quarters} />
          <tr>
            <td className={`${cell} text-right font-semibold`} colSpan={quarters.length + 1}>
              General average
            </td>
            <td className={`${num} font-semibold`}>{average ?? ""}</td>
            <td className={`${cell} text-center`}>
              {average === null ? "" : average >= 75 ? "Passed" : "Failed"}
            </td>
          </tr>
        </tbody>
      </table>
    </ScrollBox>
  );
}

/** One learner's SF9 (Report on Learning Progress and Achievement), sized for one printed page. */
export function ReportCard({
  learner,
  section,
  subjects,
  schoolDays,
  profile,
  schoolYearName,
  today,
}: {
  learner: Learner;
  section: { name: string; grade: number; adviser_name: string | null };
  subjects: readonly Subject[];
  schoolDays: readonly { month: string; days: number }[];
  profile: SchoolProfile | null;
  schoolYearName: string;
  today: Date;
}) {
  const { student } = learner;
  const taken = subjects.filter((s) => s.strand === null || s.strand === learner.strand);
  const areas = learningAreas(taken, learner.grades);
  const seniorHigh = section.grade >= 11;
  const months = schoolDays.toSorted((a, b) => a.month.localeCompare(b.month));
  const presentIn = (month: string) =>
    learner.attendance.find((a) => a.month === month)?.days_present ?? null;
  const rating = (statement: number, quarter: number) =>
    learner.core_value_ratings.find((r) => r.statement === statement && r.quarter === quarter)
      ?.rating ?? "";
  const totalDays = months.reduce((n, m) => n + m.days, 0);
  const totalPresent = months.reduce((n, m) => n + (presentIn(m.month) ?? 0), 0);

  return (
    <article className="grid grid-cols-[minmax(0,1fr)] gap-4 break-after-page rounded-lg border bg-background p-6 text-foreground print:text-black print:rounded-none print:border-0 print:p-0">
      <header className="text-center">
        <p className="text-xs">SF9 – Report on Learning Progress and Achievement</p>
        {profile?.name && <p className="font-bold uppercase">{profile.name}</p>}
        {profile?.address && <p className="text-xs">{profile.address}</p>}
        <p className="text-xs">School year {schoolYearName}</p>
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-3">
        <div className="col-span-2 flex gap-1">
          <dt className="font-semibold">Name:</dt>
          <dd>{listName(student)}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">LRN:</dt>
          <dd>{student.lrn ?? "—"}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">Age:</dt>
          <dd>{student.date_of_birth ? ageFrom(student.date_of_birth, today) : "—"}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">Sex:</dt>
          <dd>{student.sex ? (sexes[student.sex as keyof typeof sexes] ?? student.sex) : "—"}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">Grade and section:</dt>
          <dd>
            {gradeLabel(section.grade)} – {section.name}
          </dd>
        </div>
        {seniorHigh && (
          <div className="flex gap-1">
            <dt className="font-semibold">Strand:</dt>
            <dd>
              {learner.strand
                ? (strands[learner.strand as keyof typeof strands] ?? learner.strand)
                : "—"}
            </dd>
          </div>
        )}
      </dl>

      {seniorHigh ? (
        [1, 2].map((semester) => (
          <LearningAreasTable
            key={semester}
            title={semester === 1 ? "First semester" : "Second semester"}
            areas={areas.filter((a) => a.subject.semester === semester)}
            quarters={quartersOf(semester)}
            average={generalAverage(areas, semester)}
          />
        ))
      ) : (
        <LearningAreasTable
          areas={areas}
          quarters={quartersOf(null)}
          average={generalAverage(areas)}
        />
      )}

      {months.length > 0 && (
        <ScrollBox label="Report card table">
          <table className="w-full border-collapse text-xs">
            <caption className="mb-1 text-left font-semibold">Report on attendance</caption>
            <thead>
              <tr>
                <td className={cell} />
                {months.map((m) => (
                  <th key={m.month} className={cell}>
                    {monthLabel(m.month)}
                  </th>
                ))}
                <th className={cell}>Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className={`${cell} text-left`}>
                  School days
                </th>
                {months.map((m) => (
                  <td key={m.month} className={num}>
                    {m.days}
                  </td>
                ))}
                <td className={num}>{totalDays}</td>
              </tr>
              <tr>
                <th scope="row" className={`${cell} text-left`}>
                  Days present
                </th>
                {months.map((m) => (
                  <td key={m.month} className={num}>
                    {presentIn(m.month) ?? ""}
                  </td>
                ))}
                <td className={num}>{totalPresent}</td>
              </tr>
              <tr>
                <th scope="row" className={`${cell} text-left`}>
                  Days absent
                </th>
                {months.map((m) => {
                  const present = presentIn(m.month);
                  return (
                    <td key={m.month} className={num}>
                      {present === null ? "" : m.days - present}
                    </td>
                  );
                })}
                <td className={num}>{totalDays - totalPresent}</td>
              </tr>
            </tbody>
          </table>
        </ScrollBox>
      )}

      <ScrollBox label="Report card table">
        <table className="w-full border-collapse text-xs">
          <caption className="mb-1 text-left font-semibold">
            Report on learner's observed values
          </caption>
          <thead>
            <tr>
              <th className={`${cell} w-28`}>Core values</th>
              <th className={cell}>Behavior statements</th>
              {[1, 2, 3, 4].map((q) => (
                <th key={q} className={`${cell} w-8`}>
                  Q{q}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {coreValues.flatMap((v) =>
              v.statements.map((s, i) => (
                <tr key={s.n}>
                  {i === 0 && (
                    <th
                      scope="rowgroup"
                      rowSpan={v.statements.length}
                      className={`${cell} text-left`}
                    >
                      {v.value}
                    </th>
                  )}
                  <td className={cell}>{s.text}</td>
                  {[1, 2, 3, 4].map((q) => (
                    <td key={q} className={num}>
                      {rating(s.n, q)}
                    </td>
                  ))}
                </tr>
              )),
            )}
          </tbody>
        </table>
      </ScrollBox>
      <p className="text-[10px]">
        AO – Always observed · SO – Sometimes observed · RO – Rarely observed · NO – Not observed
      </p>

      <footer className="mt-6 grid grid-cols-2 gap-8 text-center text-xs">
        <div>
          <p className="border-foreground border-t pt-1 font-semibold uppercase print:border-black">
            {section.adviser_name ?? " "}
          </p>
          <p>Adviser</p>
        </div>
        <div>
          <p className="border-foreground border-t pt-1 font-semibold uppercase print:border-black">
            {profile?.principal_name ?? " "}
          </p>
          <p>Principal</p>
        </div>
      </footer>
    </article>
  );
}
