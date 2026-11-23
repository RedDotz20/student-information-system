import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { gradeLabel, gradesByLevel } from "@/lib/grade-levels";

type GradeSelectProps = {
  id: string;
  value: number | null | undefined;
  onChange: (grade: number) => void;
  invalid?: boolean;
  placeholder?: string;
};

/** Grade picker grouped by level (Preschool, Elementary, JHS, SHS). */
export function GradeSelect({
  id,
  value,
  onChange,
  invalid,
  placeholder = "Select a grade",
}: GradeSelectProps) {
  return (
    <Select
      value={value === null || value === undefined ? "" : String(value)}
      onValueChange={(v) => onChange(Number(v))}
    >
      <SelectTrigger id={id} aria-invalid={invalid} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(gradesByLevel).map(([level, grades]) => (
          <SelectGroup key={level}>
            <SelectLabel>{level}</SelectLabel>
            {grades.map((g) => (
              <SelectItem key={g} value={String(g)}>
                {gradeLabel(g)}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
