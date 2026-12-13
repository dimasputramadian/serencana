import {
  FolderKanban,
  KanbanSquare,
  PackageCheck,
  ReceiptText,
  WifiOff,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ServiceWorkerRegistrar } from "@/components/providers/sw-registrar";

const PLANNED_CAPABILITIES = [
  {
    title: "Collaborative Workspace",
    phase: "Phase 03",
    description:
      "Ruang kerja terisolasi per kegiatan dengan peran Owner, Admin, Member, dan Viewer serta undangan privat.",
    icon: FolderKanban,
  },
  {
    title: "Kanban Task Management",
    phase: "Phase 04–05",
    description:
      "Papan tugas dengan kolom kustom, urutan persisten, checklist, komentar, dan lampiran privat.",
    icon: KanbanSquare,
  },
  {
    title: "Logistics Management",
    phase: "Phase 07",
    description:
      "Daftar perlengkapan bersama dengan PIC, jumlah, status kesiapan, dan tautan ke pengeluaran.",
    icon: PackageCheck,
  },
  {
    title: "Shared Expenses & Settlement",
    phase: "Phase 08–09",
    description:
      "Catat pengeluaran integer IDR, bagi rata/bobot/eksak, dan konfirmasi pelunasan oleh penerima.",
    icon: ReceiptText,
  },
  {
    title: "Offline-First Collaboration",
    phase: "Phase 06–10",
    description:
      "Penyimpanan lokal IndexedDB per akun dengan outbox persisten, idempotensi server, dan resolusi konflik.",
    icon: WifiOff,
  },
] as const;

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ServiceWorkerRegistrar />
      <PublicHeader />

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <section aria-labelledby="hero-title" className="max-w-3xl">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Badge variant="gold">Plan. Work. Split. Together.</Badge>
            <Badge variant="info">Phase 01 · Project Foundation</Badge>
          </div>

          <h1
            id="hero-title"
            className="font-serif text-[42px] font-semibold leading-[1.08] tracking-tight text-foreground sm:text-6xl"
          >
            Banyak kepala.{" "}
            <span className="italic text-primary">Satu rencana.</span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-secondary-foreground sm:text-lg">
            Rencanakan kegiatan, bagi tanggung jawab, dan kelola pengeluaran
            bersama dalam satu ruang kolaborasi.
          </p>
        </section>

        <section
          id="status-fase"
          aria-label="Status implementasi saat ini"
          className="mt-10"
        >
          <Alert variant="info">
            <AlertTitle>Tahap Fondasi Aktif (Phase 01)</AlertTitle>
            <AlertDescription>
              Halaman ini menampilkan fondasi sistem desain Warm Dark Editorial,
              dukungan tema gelap/terang/sistem, dan kerangka teknis awal. Modul
              autentikasi, workspace, Kanban, logistik, dan keuangan akan
              dibangun bertahap pada fase berikutnya.
            </AlertDescription>
          </Alert>
        </section>

        <section
          id="kapabilitas"
          aria-labelledby="capabilities-heading"
          className="mt-14"
        >
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="capabilities-heading"
                className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              >
                Kapabilitas yang Direncanakan
              </h2>
              <p className="mt-1 text-sm text-secondary-foreground">
                Dirancang bertahap sesuai peta jalan pengembangan Serencana.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PLANNED_CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-[6px] bg-surface-raised text-primary">
                        <Icon aria-hidden="true" className="h-5 w-5" />
                      </div>
                      <Badge variant="default">{item.phase} · Terjadwal</Badge>
                    </div>
                    <CardTitle>{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{item.description}</CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
