import { useQuery } from "@tanstack/react-query";
import { schoolProfileQueryOptions } from "./queries";

/** School letterhead shown only when printing. */
export function ReportHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { data: profile } = useQuery(schoolProfileQueryOptions());
  return (
    <div className="mb-4 hidden text-center print:block">
      {profile?.name && <p className="font-bold text-lg uppercase">{profile.name}</p>}
      {profile?.address && <p className="text-sm">{profile.address}</p>}
      {profile?.phones && <p className="text-xs">{profile.phones}</p>}
      {profile?.emails && <p className="text-xs">{profile.emails}</p>}
      <p className="mt-3 font-semibold uppercase">{title}</p>
      {subtitle && <p className="text-sm">{subtitle}</p>}
    </div>
  );
}

/** "Prepared by" line shown only when printing. */
export function ReportFooter() {
  const { data: profile } = useQuery(schoolProfileQueryOptions());
  if (!profile?.prepared_by) return null;
  return <p className="mt-8 hidden text-sm print:block">Prepared by: {profile.prepared_by}</p>;
}
