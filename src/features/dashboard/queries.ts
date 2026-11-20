import { queryOptions } from "@tanstack/react-query";
import { supabase, toError } from "@/lib/supabase";

export const statsKeys = { all: ["stats"] as const };

async function count(table: "students" | "courses" | "enrollments", status?: string) {
  const query = supabase.from(table).select("*", { count: "exact", head: true });
  const { count, error } = status
    ? await supabase
        .from("enrollments")
        .select("*", { count: "exact", head: true })
        .eq("status", status)
    : await query;
  if (error) throw toError(error);
  return count ?? 0;
}

export const statsQueryOptions = () =>
  queryOptions({
    queryKey: statsKeys.all,
    queryFn: async () => {
      const [students, courses, enrollments, active] = await Promise.all([
        count("students"),
        count("courses"),
        count("enrollments"),
        count("enrollments", "enrolled"),
      ]);
      return { students, courses, enrollments, active };
    },
  });
