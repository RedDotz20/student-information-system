import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import {
  copySubjects,
  createSubject,
  deleteSubject,
  getSectionRecords,
  listSchoolDays,
  listSubjects,
  saveAttendance,
  saveCoreValues,
  saveGrades,
  updateSubject,
} from "./api";
import type { SubjectFormValues } from "./schema";

export const gradeKeys = {
  all: ["grades"] as const,
  subjects: (schoolYearId: string) => [...gradeKeys.all, "subjects", schoolYearId] as const,
  section: (sectionId: string) => [...gradeKeys.all, "section", sectionId] as const,
  schoolDays: (schoolYearId: string) => [...gradeKeys.all, "school-days", schoolYearId] as const,
};

export const subjectsQueryOptions = (schoolYearId: string) =>
  queryOptions({
    queryKey: gradeKeys.subjects(schoolYearId),
    queryFn: () => listSubjects(schoolYearId),
  });

export const sectionRecordsQueryOptions = (sectionId: string) =>
  queryOptions({
    queryKey: gradeKeys.section(sectionId),
    queryFn: () => getSectionRecords(sectionId),
  });

export const schoolDaysQueryOptions = (schoolYearId: string) =>
  queryOptions({
    queryKey: gradeKeys.schoolDays(schoolYearId),
    queryFn: () => listSchoolDays(schoolYearId),
  });

function useSaved(message: string) {
  const queryClient = useQueryClient();
  return {
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: gradeKeys.all });
      void queryClient.invalidateQueries({ queryKey: auditKeys.all });
      toast.success(message);
    },
    onError: (error: Error) => toast.error(error.message),
  };
}

export function useCreateSubject(schoolYearId: string, grade: number) {
  return useMutation({
    mutationFn: (values: SubjectFormValues) => createSubject(schoolYearId, grade, values),
    ...useSaved("Subject added"),
  });
}

export function useUpdateSubject(grade: number) {
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: SubjectFormValues }) =>
      updateSubject(id, grade, values),
    ...useSaved("Subject saved"),
  });
}

export function useDeleteSubject() {
  return useMutation({ mutationFn: deleteSubject, ...useSaved("Subject deleted") });
}

export function useCopySubjects(schoolYearId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ from, to }: { from: number; to: number }) =>
      copySubjects(schoolYearId, from, to),
    onSuccess: (added) => {
      void queryClient.invalidateQueries({ queryKey: gradeKeys.all });
      toast.success(added === 0 ? "No new subjects to copy" : `${added} subjects copied`);
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useSaveGrades() {
  return useMutation({ mutationFn: saveGrades, ...useSaved("Grades saved") });
}

export function useSaveAttendance() {
  return useMutation({ mutationFn: saveAttendance, ...useSaved("Attendance saved") });
}

export function useSaveCoreValues() {
  return useMutation({ mutationFn: saveCoreValues, ...useSaved("Core values saved") });
}
