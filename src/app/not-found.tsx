import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <p className="font-mono text-sm font-medium text-primary">404</p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-foreground">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm text-secondary-foreground">
        Tautan yang Anda buka tidak tersedia atau belum diimplementasikan pada
        tahap fondasi ini.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">Kembali ke beranda</Link>
      </Button>
    </main>
  );
}
