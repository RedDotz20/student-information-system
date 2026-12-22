import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { courseKeys } from "@/features/courses/queries";
import { getProfile, listUsers, updateUserAccess } from "./api";
import type { UserAccessFormValues } from "./schema";

export const userKeys = {
  all: ["users"] as const,
  list: () => [...userKeys.all, "list"] as const,
  profile: (id: string) => [...userKeys.all, "profile", id] as const,
};

export const usersQueryOptions = () =>
  queryOptions({ queryKey: userKeys.list(), queryFn: listUsers });

export const profileQueryOptions = (id: string) =>
  queryOptions({ queryKey: userKeys.profile(id), queryFn: () => getProfile(id) });

export function useUpdateUserAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: UserAccessFormValues }) =>
      updateUserAccess(id, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
      void queryClient.invalidateQueries({ queryKey: courseKeys.all });
      toast.success("Access updated");
    },
    onError: (error) => toast.error(error.message),
  });
}
