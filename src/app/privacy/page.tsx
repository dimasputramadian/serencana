import Link from "next/link";
import { getRequestLocale } from "@/lib/i18n/server";
import { PublicFooter } from "@/components/layout/public-footer";

const copy = {
  id: {
    title: "Privasi",
    intro: "Serencana menyimpan data akun dan isi ruang kerja agar anggota yang berwenang bisa berkolaborasi dan mencatat pengeluaran bersama.",
    sections: [
      ["Akses ruang kerja", "Akses mengikuti keanggotaan dan peran. Bukti transfer dibatasi ke pihak yang terlibat. Pengelola platform memakai ringkasan operasional dan data yang dikirim lewat umpan balik."],
      ["Data di perangkat", "Ruang kerja yang diunduh dan perubahan yang belum terkirim tersimpan di browser perangkat. Gunakan perangkat tepercaya. Pencabutan akses baru bisa diperiksa oleh perangkat setelah tersambung kembali."],
      ["Notifikasi", "Notifikasi push bersifat opsional. Pesan push memakai pengenal notifikasi dan membuka kotak masuk setelah pengguna masuk."],
      ["Pemindaian struk", "Jika pemindaian lewat penyedia diaktifkan, gambar dikirim hanya ketika Anda memilih tindakan kirim. Hasil pemindaian dapat ditinjau sebelum dimasukkan ke draf pengeluaran."],
      ["Ekspor dan penghapusan akun", "Buka pengaturan akun untuk mengunduh data yang tersedia atau meminta penghapusan. Kepemilikan ruang kerja dan kewajiban keuangan harus diselesaikan terlebih dahulu. Riwayat keuangan bersama dapat tetap disimpan untuk anggota yang berwenang."],
    ],
    home: "Kembali ke beranda",
  },
  en: {
    title: "Privacy",
    intro: "Serencana stores account and workspace data so authorized members can collaborate and record shared expenses.",
    sections: [
      ["Workspace access", "Access follows membership and roles. Transfer proofs are limited to the parties involved. Platform operators use operational summaries and information submitted through feedback."],
      ["Data on your device", "Downloaded workspaces and unsent changes are stored in your browser. Use a trusted device. A device can check for revoked access once it reconnects."],
      ["Notifications", "Push notifications are optional. Push messages carry a notification identifier and open the inbox after you sign in."],
      ["Receipt scanning", "When provider scanning is enabled, the image is sent only when you choose to send it. You can review the extracted details before entering them into an expense draft."],
      ["Account export and deletion", "Open account settings to download available data or request deletion. Transfer workspace ownership and resolve outstanding obligations first. Shared financial history may be retained for authorized members."],
    ],
    home: "Back to home",
  },
};

export default async function PrivacyPage() {
  const content = copy[await getRequestLocale()];
  return <>
    <main id="main-content" tabIndex={-1} className="mx-auto grid max-w-3xl gap-8 px-5 py-12 sm:px-8">
      <Link href="/" className="w-fit text-primary underline">{content.home}</Link>
      <h1 className="font-serif text-4xl">{content.title}</h1>
      <p>{content.intro}</p>
      {content.sections.map(([title, body]) => <section key={title} className="grid gap-2">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="text-secondary-foreground">{body}</p>
      </section>)}
    </main>
    <PublicFooter />
  </>;
}
