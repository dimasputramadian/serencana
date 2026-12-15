import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";

export default async function NotFound() {
  const locale = await getRequestLocale();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <p className="font-mono text-sm font-medium text-primary">404</p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-foreground">
        {t(locale,"notFound")}
      </h1>
      <p className="mt-2 max-w-md text-sm text-secondary-foreground">
        {t(locale,"notFoundDesc")}
      </p>
      <Button asChild className="mt-6">
        <Link href="/">{t(locale,"backHome")}</Link>
      </Button>
    </main>
  );
}
