import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import {
  createStaffMember,
  deleteStaffMember,
  deleteStaffMembers,
  getStaffMember,
  listStaffMembers,
  listStaffMembersPage,
  type StaffListParams,
  setStaffMembersStatus,
  updateStaffMember,
} from "./api";
import { type EmploymentStatus, employmentStatuses, type StaffMemberFormValues } from "./schema";

export const personnelKeys = {
  all: ["personnel"] as const,
  list: () => [...personnelKeys.all, "list"] as const,
  page: (params: StaffListParams) => [...personnelKeys.all, "page", params] as const,
  detail: (id: string) => [...personnelKeys.all, "detail", id] as const,
};

export const personnelQueryOptions = () =>
  queryOptions({ queryKey: personnelKeys.list(), queryFn: listStaffMembers });

export const personnelPageQueryOptions = (params: StaffListParams) =>
  queryOptions({
    queryKey: personnelKeys.page(params),
    queryFn: () => listStaffMembersPage(params),
  });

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

export function useSetStaffMembersStatus() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: EmploymentStatus }) =>
      setStaffMembersStatus(ids, status),
    onSuccess: (_data, { ids, status }) => {
      invalidate();
      toast.success(`${ids.length} marked ${employmentStatuses[status].toLowerCase()}`);
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteStaffMembers() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: deleteStaffMembers,
    onSuccess: (_data, ids) => {
      invalidate();
      toast.success(`${ids.length} personnel deleted`);
    },
    onError: (error) => toast.error(error.message),
  });
}
