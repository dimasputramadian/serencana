export type Module = "board"|"logistics"|"finance"|"budget"|"calendar"|"notes"|"files";
export const templates = {
  general: ["board","calendar","notes","files"],
  hiking: ["board","logistics","finance","budget","calendar","notes","files"],
  kepanitiaan: ["board","logistics","finance","budget","calendar","notes","files"],
  travel: ["board","logistics","finance","budget","calendar","notes"],
  shared_living: ["board","logistics","finance","budget","calendar"],
  custom: []
} satisfies Record<string,Module[]>;
export const icons = {compass:"✥",mountain:"△",home:"⌂",flag:"⚑",sun:"☀",book:"▤"};
export type Role = "owner"|"admin"|"member"|"viewer";
export type Space = {
  id:string; name:string; description:string|null; template_key:keyof typeof templates;
  icon:keyof typeof icons; planned_modules:string[]|null; version:number; archived_at:string|null;
};
export type Member = { id:string; user_id:string; full_name:string; role:Role };
export type Invite = { id:string; role:Role; expires_at:string; use_count:number; max_uses:number };
export type Operation = "create"|"edit"|"archive"|"restore"|"delete"|"invite"|"join"|"revoke"|"role"|"transfer"|"remove"|"leave";

const labels = {
  list:["Ruang kerja","Workspaces"], create:["Buat ruang kerja","Create workspace"], join:["Gabung","Join"],
  roomCode:["Kode ruang","Room code"], joinInput:["Tautan undangan atau kode ruang","Invitation link or room code"],
  rateLimited:["Terlalu banyak percobaan kode. Coba lagi dalam 15 menit.","Too many code attempts. Try again in 15 minutes."],
  empty:["Belum ada ruang kerja. Buat ruang pertama atau gunakan tautan undangan.","No workspaces yet. Create one or use an invitation link."],
  name:["Nama ruang kerja","Workspace name"], desc:["Deskripsi","Description"], template:["Templat","Template"], icon:["Ikon","Icon"],
  general:["Proyek umum","General project"], hiking:["Pendakian & kemah","Hiking & camping"], kepanitiaan:["Kepanitiaan","Event committee"],
  travel:["Perjalanan","Travel"], shared_living:["Rumah bersama","Shared living"], custom:["Kustom","Custom"],
  compass:["Kompas","Compass"],mountain:["Gunung","Mountain"],home:["Rumah","Home"],flag:["Bendera","Flag"],sun:["Matahari","Sun"],book:["Buku","Book"],
  board:["Papan","Board"], logistics:["Logistik","Logistics"], finance:["Keuangan","Finance"], budget:["Anggaran","Budget"], calendar:["Kalender","Calendar"], notes:["Catatan","Notes"], files:["Berkas","Files"],
  boards:["Papan","Boards"], modules:["Preferensi modul","Module preferences"], later:["Papan, Logistik dan Keuangan tersedia. Pilihan lain disimpan untuk nanti. Anggaran memerlukan Keuangan.","Boards, Logistics and Finance are available. Other preferences are saved for later. Budget requires Finance."],
  overview:["Ringkasan","Overview"], members:["Anggota","Members"], settings:["Pengaturan ruang","Workspace settings"],
  owner:["Pemilik","Owner"],admin:["Admin","Admin"],member:["Anggota","Member"],viewer:["Pengamat","Viewer"],you:["Anda","You"],
  edit:["Simpan perubahan","Save changes"], archive:["Arsipkan","Archive"],restore:["Pulihkan","Restore"],archived:["Diarsipkan","Archived"],
  delete:["Hapus ruang kerja","Delete workspace"], confirm:["Ketik nama ruang kerja untuk menghapusnya setelah masuk ulang.","Sign in again, then type the workspace name to delete it."],
  reauth:["Masuk ulang dalam 5 menit sebelum menghapus.","Sign in again within five minutes of deletion."],
  invite:["Buat undangan","Create invitation"], invites:["Undangan aktif","Active invitations"], link:["Tautan undangan","Invitation link"],
  copy:["Salin","Copy"], copied:["Tersalin","Copied"], manual:["Pilih dan salin tautan secara manual.","Select and copy the link manually."],
  once:["Salin sekarang. Tautan hanya ditampilkan sekali.","Copy now. The link is shown only once."],
  days:["Masa berlaku (hari)","Valid for (days)"], uses:["Batas penggunaan","Use limit"], revoke:["Cabut","Revoke"],
  noLinks:["Tidak ada undangan aktif.","No active invitations."], role:["Ubah peran","Change role"],transfer:["Alihkan kepemilikan","Transfer ownership"],
  remove:["Keluarkan","Remove"],leave:["Keluar dari ruang","Leave workspace"],guard:["Alihkan kepemilikan sebelum keluar.","Transfer ownership before leaving."],
  check:["Lanjutkan?","Continue?"],warning:["Pengarsipan mencabut semua undangan aktif.","Archiving revokes all active links."],
  invalid:["Undangan tidak valid, kedaluwarsa, dicabut, atau habis. Minta tautan baru.","Invalid, expired, revoked or used invitation. Request a new link."],
  duplicate:["Anda sudah menjadi anggota.","You are already a member."],denied:["Ruang tidak tersedia atau akses ditolak.","Workspace unavailable or access denied."],
  failed:["Permintaan gagal. Periksa koneksi dan coba lagi.","Request failed. Check your connection and try again."],
  stale:["Data berubah. Muat ulang sebelum mencoba lagi.","Changes detected. Reload before trying again."],
  offline:["Anda luring. Sambungkan kembali untuk melanjutkan.","Offline. Reconnect to continue."], retry:["Muat ulang","Reload"],
  loading:["Memuat ruang kerja…","Loading workspaces…"],saved:["Berhasil disimpan.","Changes saved."],switcher:["Pilih ruang","Switch workspace"],
  nav:["Navigasi","Navigation"], newInvite:["Anda diundang ke ruang kerja.","You’re invited to a workspace."],
  fields:["Periksa isian formulir.","Check the form fields."], active:["Aktif","Active"], open:["Buka","Open"]
};
export function words(locale:string) {
  return (key:keyof typeof labels) => labels[key][locale==="en"?1:0]!;
}
