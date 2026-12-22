import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { statsKeys } from "@/features/dashboard/queries";
import { enrollmentKeys } from "@/features/enrollments/queries";
import {
  assignTeacher,
  createCourse,
  deleteCourse,
  getCourse,
  listCourses,
  unassignTeacher,
  updateCourse,
} from "./api";
import type { CourseFormValues } from "./schema";

export const courseKeys = {
  all: ["courses"] as const,
  list: () => [...courseKeys.all, "list"] as const,
  detail: (id: string) => [...courseKeys.all, "detail", id] as const,
};

export const coursesQueryOptions = () =>
  queryOptions({ queryKey: courseKeys.list(), queryFn: listCourses });

export const courseQueryOptions = (id: string) =>
  queryOptions({ queryKey: courseKeys.detail(id), queryFn: () => getCourse(id) });

export function useCreateCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCourse,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all });
      void queryClient.invalidateQueries({ queryKey: statsKeys.all });
      toast.success("Course created");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateCourse(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CourseFormValues) => updateCourse(id, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all });
      void queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
      toast.success("Course updated");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCourse,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all });
      void queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
      void queryClient.invalidateQueries({ queryKey: statsKeys.all });
      toast.success("Course deleted");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useAssignTeacher(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (teacherId: string) => assignTeacher(courseId, teacherId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all });
      toast.success("Teacher assigned");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUnassignTeacher(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (teacherId: string) => unassignTeacher(courseId, teacherId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all });
      toast.success("Teacher unassigned");
    },
    onError: (error) => toast.error(error.message),
  });
}
