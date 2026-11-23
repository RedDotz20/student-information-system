import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import {
  createDocument,
  deleteDocument,
  listMissingDocuments,
  listStudentDocuments,
  type StudentDocument,
  updateDocument,
} from "./api";
import type { DocumentFormValues } from "./schema";

export const documentKeys = {
  all: ["documents"] as const,
  student: (studentId: string) => [...documentKeys.all, "student", studentId] as const,
  missing: (schoolYearId: string) => [...documentKeys.all, "missing", schoolYearId] as const,
};

export const studentDocumentsQueryOptions = (studentId: string) =>
  queryOptions({
    queryKey: documentKeys.student(studentId),
    queryFn: () => listStudentDocuments(studentId),
  });

export const missingDocumentsQueryOptions = (schoolYearId: string) =>
  queryOptions({
    queryKey: documentKeys.missing(schoolYearId),
    queryFn: () => listMissingDocuments(schoolYearId),
  });

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: documentKeys.all });
    void queryClient.invalidateQueries({ queryKey: auditKeys.all });
  };
}

type SaveArgs = { values: DocumentFormValues; file?: File };

export function useCreateDocument(studentId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ values, file }: SaveArgs) => createDocument(studentId, values, file),
    onSuccess: () => {
      invalidate();
      toast.success("Document added");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateDocument() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ doc, values, file }: SaveArgs & { doc: StudentDocument }) =>
      updateDocument(doc, values, file),
    onSuccess: () => {
      invalidate();
      toast.success("Document saved");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteDocument() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: deleteDocument,
    onSuccess: () => {
      invalidate();
      toast.success("Document deleted");
    },
    onError: (error) => toast.error(error.message),
  });
}
