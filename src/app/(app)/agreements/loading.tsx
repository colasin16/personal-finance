import { useTranslations } from "next-intl";
import { LoadingPage } from "@/components/skeletons";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function AgreementsLoading() {
  const t = useTranslations("agreements");
  return (
    <LoadingPage>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="gap-3 py-4">
              <CardContent className="space-y-3 px-4">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <div className="flex justify-between gap-2 pt-1">
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-3 w-36" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Skeleton className="h-9 w-40" />
      </div>
    </LoadingPage>
  );
}
