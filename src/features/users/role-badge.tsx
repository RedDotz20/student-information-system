import { Badge } from "@/components/ui/badge";
import type { AppRole } from "@/features/auth/permissions";

export function RoleBadge({ role }: { role: AppRole | null }) {
  if (!role) return <Badge variant="destructive">No access</Badge>;
  return (
    <Badge variant={role === "admin" ? "default" : "secondary"} className="capitalize">
      {role}
    </Badge>
  );
}
