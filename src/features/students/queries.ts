import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import { statsKeys } from "@/features/dashboard/queries";
import { enrollmentKeys } from "@/features/enrollments/queries";
import { sectionKeys } from "@/features/sections/queries";
import { createStudent, deleteStudent, getStudent, listStudents, updateStudent } from "./api";
import type { StudentFormValues } from "./schema";

export const studentKeys = {
  all: ["students"] as const,
  list: (schoolYearId: string, search: string) =>
    [...studentKeys.all, "list", schoolYearId, { search }] as const,
  detail: (id: string) => [...studentKeys.all, "detail", id] as const,
};

export const studentsQueryOptions = (schoolYearId: string, search = "") =>
  queryOptions({
    queryKey: studentKeys.list(schoolYearId, search),
    queryFn: () => listStudents(schoolYearId, search),
  });

export const studentQueryOptions = (id: string) =>
  queryOptions({ queryKey: studentKeys.detail(id), queryFn: () => getStudent(id) });

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createStudent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentKeys.all });
      void queryClient.invalidateQueries({ queryKey: statsKeys.all });
      toast.success("Student created");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateStudent(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: StudentFormValues) => updateStudent(id, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentKeys.all });
      void queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
      void queryClient.invalidateQueries({ queryKey: sectionKeys.all });
      void queryClient.invalidateQueries({ queryKey: auditKeys.all });
      toast.success("Student updated");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteStudent,
    onSuccess: () => {
      // Enrollments cascade-delete with the student.
      void queryClient.invalidateQueries({ queryKey: studentKeys.all });
      void queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
      void queryClient.invalidateQueries({ queryKey: sectionKeys.all });
      void queryClient.invalidateQueries({ queryKey: statsKeys.all });
      toast.success("Student deleted");
    },
    onError: (error) => toast.error(error.message),
  });
}
