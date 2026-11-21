import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import {
  createStaffMember,
  deleteStaffMember,
  getStaffMember,
  listStaffMembers,
  updateStaffMember,
} from "./api";
import type { StaffMemberFormValues } from "./schema";

export const personnelKeys = {
  all: ["personnel"] as const,
  list: () => [...personnelKeys.all, "list"] as const,
  detail: (id: string) => [...personnelKeys.all, "detail", id] as const,
};

export const personnelQueryOptions = () =>
  queryOptions({ queryKey: personnelKeys.list(), queryFn: listStaffMembers });

export const staffMemberQueryOptions = (id: string) =>
  queryOptions({ queryKey: personnelKeys.detail(id), queryFn: () => getStaffMember(id) });

// Advisers show on sections, so refresh those too.
function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [personnelKeys.all, ["sections"], auditKeys.all]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

export function useCreateStaffMember() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: createStaffMember,
    onSuccess: () => {
      invalidate();
      toast.success("Personnel added");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateStaffMember(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (values: StaffMemberFormValues) => updateStaffMember(id, values),
    onSuccess: () => {
      invalidate();
      toast.success("Personnel saved");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteStaffMember() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: deleteStaffMember,
    onSuccess: () => {
      invalidate();
      toast.success("Personnel deleted");
    },
    onError: (error) => toast.error(error.message),
  });
}
