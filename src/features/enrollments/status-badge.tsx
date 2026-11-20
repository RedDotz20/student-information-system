import { Badge } from "@/components/ui/badge";

const variants = {
  enrolled: "default",
  completed: "secondary",
  dropped: "outline",
} as const;

export function StatusBadge({ status }: { status: string }) {
  const variant = variants[status as keyof typeof variants] ?? "outline";
  return (
    <Badge variant={variant} className="capitalize">
      {status}
    </Badge>
  );
}
