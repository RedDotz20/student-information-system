import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requireCapability } from "@/features/auth/permissions";
import { CourseForm } from "@/features/courses/course-form";
import { useCreateCourse } from "@/features/courses/queries";

export const Route = createFileRoute("/_authed/courses/new")({
  beforeLoad: requireCapability("manageRecords"),
  component: NewCoursePage,
});

function NewCoursePage() {
  const navigate = useNavigate();
  const createCourse = useCreateCourse();

  return (
    <>
      <PageHeader title="New course" description="Add a course to the catalog." />
      <Card>
        <CardContent>
          <CourseForm
            submitLabel="Create course"
            onSubmit={async (values) => {
              const course = await createCourse.mutateAsync(values).catch(() => null);
              if (course) {
                await navigate({ to: "/courses/$courseId", params: { courseId: course.id } });
              }
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}
