import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Serencana — Banyak kepala. Satu rencana.",
    short_name: "Serencana",
    description:
      "Rencanakan kegiatan, bagi tanggung jawab, dan kelola pengeluaran bersama dalam satu ruang kolaborasi.",
    start_url: "/",
    id: "/",
    scope: "/",
    display: "standalone",
    background_color: "#1B1F2B",
    theme_color: "#1B1F2B",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-provisional.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
