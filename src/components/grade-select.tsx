import type { Ref } from "react";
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
  ref?: Ref<HTMLButtonElement>;
  id: string;
  value: number | null | undefined;
  onChange: (grade: number) => void;
  placeholder?: string;
};

/** Grade picker grouped by level (Preschool, Elementary, JHS, SHS). */
export function GradeSelect({
  ref,
  id,
  value,
  onChange,
  placeholder = "Select a grade",
}: GradeSelectProps) {
  return (
    <Select
      value={value === null || value === undefined ? "" : String(value)}
      onValueChange={(v) => onChange(Number(v))}
    >
      <SelectTrigger ref={ref} id={id} className="w-full">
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
