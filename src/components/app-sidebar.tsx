import { useQuery } from "@tanstack/react-query";
import { Link, type LinkProps } from "@tanstack/react-router";
import {
  BookOpenCheck,
  CalendarRange,
  ClipboardCheck,
  DatabaseBackup,
  FileChartColumn,
  FileCheck,
  GraduationCap,
  IdCard,
  LayoutDashboard,
  LayoutGrid,
  Library,
  LogOut,
  type LucideIcon,
  Menu,
  Settings,
  Users,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { schoolProfileQueryOptions } from "@/features/school-profile/queries";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { ThemeMenu } from "@/features/theme/ThemeMenu";
import { supabase } from "@/lib/supabase";

type NavItem = {
  to: LinkProps["to"];
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  adminOnly?: boolean;
};

const navGroups: { label?: string; items: NavItem[] }[] = [
  { items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true }] },
  {
    label: "Learners",
    items: [
      { to: "/students", label: "Students", icon: Users },
      { to: "/enrollments", label: "Enrollment", icon: ClipboardCheck },
      { to: "/sections", label: "Sections", icon: LayoutGrid },
      { to: "/documents", label: "Documents", icon: FileCheck },
    ],
  },
  {
    label: "Academics",
    items: [
      { to: "/grades", label: "Grades", icon: BookOpenCheck },
      { to: "/subjects", label: "Subjects", icon: Library },
    ],
  },
  {
    label: "School",
    items: [
      { to: "/personnel", label: "Personnel", icon: IdCard },
      { to: "/reports", label: "Reports", icon: FileChartColumn },
      { to: "/school-years", label: "School years", icon: CalendarRange },
    ],
  },
  {
    label: "Data",
    items: [
      { to: "/backup", label: "Backup, restore & import", icon: DatabaseBackup, adminOnly: true },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

type SidebarProps = { email: string; isAdmin: boolean };

function SidebarContent({
  email,
  isAdmin,
  onNavigate,
}: SidebarProps & { onNavigate?: () => void }) {
  // Non-blocking: the shell renders before these resolve.
  const { data: profile } = useQuery(schoolProfileQueryOptions());
  const { data: year } = useQuery({ ...currentSchoolYearQueryOptions(), retry: false });

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground [--ring:var(--sidebar-ring)]">
      <div className="flex items-start gap-3 px-4 pt-5 pb-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
          <GraduationCap className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold text-sm leading-tight">
            {profile?.name || "Student records"}
          </p>
          <p className="mt-0.5 text-sidebar-foreground/65 text-xs">
            {year ? `School year ${year.name}` : "No current school year"}
          </p>
        </div>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 pb-4">
        {navGroups.map((group) => (
          <div key={group.label ?? "home"} className="mt-3 first:mt-0">
            {group.label && (
              <p className="px-2 pb-1 font-medium text-sidebar-foreground/70 text-xs">
                {group.label}
              </p>
            )}
            <ul className="grid gap-0.5">
              {group.items
                .filter((item) => isAdmin || !item.adminOnly)
                .map(({ to, label, icon: Icon, exact }) => (
                  <li key={label}>
                    <Link
                      to={to}
                      onClick={onNavigate}
                      activeOptions={{ exact: exact ?? false }}
                      className="group relative flex h-8 pointer-coarse:h-11 items-center gap-2.5 rounded-md px-2 text-sidebar-foreground/80 text-sm outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
                    >
                      <span
                        aria-hidden
                        className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-sidebar-primary opacity-0 group-data-[status=active]:opacity-100"
                      />
                      <Icon className="size-4 shrink-0 opacity-80" />
                      {label}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-sidebar-border border-t px-3 py-3">
        <p className="truncate px-1 pb-2 text-sidebar-foreground/65 text-xs" title={email}>
          {email}
        </p>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="flex-1 justify-start text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            onClick={() => supabase.auth.signOut()}
          >
            <LogOut />
            Sign out
          </Button>
          <ThemeMenu />
        </div>
      </div>
    </div>
  );
}

/** Fixed sidebar from `lg` up; a top bar with a slide-in drawer below that. Hidden in print. */
export function AppSidebar({ email, isAdmin }: SidebarProps) {
  const [open, setOpen] = useState(false);
  const navigated = useRef(false);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-sidebar-border border-r lg:block print:hidden">
        <SidebarContent email={email} isAdmin={isAdmin} />
      </aside>

      <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b bg-sidebar px-2 text-sidebar-foreground [--ring:var(--sidebar-ring)] lg:hidden print:hidden">
        <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
          <DialogPrimitive.Trigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <Menu />
            </Button>
          </DialogPrimitive.Trigger>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0" />
            <DialogPrimitive.Content
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] shadow-xl outline-none duration-200 data-closed:animate-out data-closed:slide-out-to-left data-open:animate-in data-open:slide-in-from-left motion-reduce:animate-none"
              onCloseAutoFocus={(e) => {
                // After a link, focus belongs to the new page's heading, not the menu button.
                if (navigated.current) e.preventDefault();
                navigated.current = false;
              }}
            >
              <DialogPrimitive.Title className="sr-only">Main menu</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                Go to a section of the system.
              </DialogPrimitive.Description>
              <SidebarContent
                email={email}
                isAdmin={isAdmin}
                onNavigate={() => {
                  navigated.current = true;
                  setOpen(false);
                }}
              />
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
        <GraduationCap className="size-4 text-sidebar-primary" />
        <span className="font-semibold text-sm">Student records</span>
      </header>
    </>
  );
}
