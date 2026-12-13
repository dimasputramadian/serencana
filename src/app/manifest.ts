import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Serencana — Banyak kepala. Satu rencana.",
    short_name: "Serencana",
    description:
      "Rencanakan kegiatan, bagi tanggung jawab, dan kelola pengeluaran bersama dalam satu ruang kolaborasi.",
    start_url: "/",
    display: "standalone",
    background_color: "#1B1F2B",
    theme_color: "#1B1F2B",
    icons: [
      {
        src: "/icons/icon-provisional.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
