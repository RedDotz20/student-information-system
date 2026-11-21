import { queryOptions } from "@tanstack/react-query";
import { listEnrollments } from "@/features/enrollments/api";
import { listSections } from "@/features/sections/api";
import { summarizeEnrollment } from "./summary";

export const statsKeys = { all: ["stats"] as const };

export const statsQueryOptions = (schoolYearId: string) =>
  queryOptions({
    queryKey: [...statsKeys.all, schoolYearId],
    queryFn: async () => {
      const [enrollments, sections] = await Promise.all([
        listEnrollments(schoolYearId),
        listSections(schoolYearId),
      ]);
      return summarizeEnrollment(enrollments, sections);
    },
  });
