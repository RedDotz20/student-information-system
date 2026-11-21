import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import { enrollmentKeys } from "@/features/enrollments/queries";
import { createSection, deleteSection, getSection, listSections, updateSection } from "./api";
import type { SectionFormValues } from "./schema";

export const sectionKeys = {
  all: ["sections"] as const,
  list: (schoolYearId: string) => [...sectionKeys.all, "list", schoolYearId] as const,
  detail: (id: string) => [...sectionKeys.all, "detail", id] as const,
};

export const sectionsQueryOptions = (schoolYearId: string) =>
  queryOptions({
    queryKey: sectionKeys.list(schoolYearId),
    queryFn: () => listSections(schoolYearId),
  });

export const sectionQueryOptions = (id: string) =>
  queryOptions({ queryKey: sectionKeys.detail(id), queryFn: () => getSection(id) });

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: sectionKeys.all });
    void queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
    void queryClient.invalidateQueries({ queryKey: auditKeys.all });
  };
}

export function useCreateSection(schoolYearId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (values: SectionFormValues) => createSection(schoolYearId, values),
    onSuccess: () => {
      invalidate();
      toast.success("Section created");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateSection(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (values: SectionFormValues) => updateSection(id, values),
    onSuccess: () => {
      invalidate();
      toast.success("Section saved");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteSection() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: deleteSection,
    onSuccess: () => {
      invalidate();
      toast.success("Section deleted");
    },
    onError: (error) => toast.error(error.message),
  });
}
