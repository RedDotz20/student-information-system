import { Badge } from "@/components/ui/badge";
import { enrollmentStatuses } from "./schema";

const variants = {
  enrolled: "default",
  for_confirmation: "secondary",
  completed: "secondary",
  cancelled: "destructive",
  transferred_out: "outline",
  dropped: "outline",
} as const;

export function StatusBadge({ status }: { status: string }) {
  const known = status in enrollmentStatuses ? (status as keyof typeof enrollmentStatuses) : null;
  return (
    <Badge variant={known ? variants[known] : "outline"}>
      {known ? enrollmentStatuses[known] : status}
    </Badge>
  );
}
