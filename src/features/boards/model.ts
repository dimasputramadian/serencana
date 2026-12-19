export type Named = { id: string; name: string };
export type Board = Named & { workspace_id: string; version: number };
export type Column = Named & { is_completed: boolean; position: string };
export type Card = {
  id: string;
  title: string;
  description: string;
  start_date: string | null;
  due_date: string | null;
  column_id: string;
  priority: number;
  labels: string[];
  members: string[];
  position: string;
  archived_at: string | null;
  version: number;
};
export type Snapshot = {
  checks?: {
    id: string;
    task_id: string;
    title: string;
    parent_id: string | null;
    member_id: string | null;
    done: boolean;
    version: number;
  }[];
  comments?: {
    id: string;
    task_id: string;
    author_id: string;
    body: string;
    parent_id: string | null;
    mentions: string[];
    created_at: string;
  }[];
  files?: { id: string; task_id: string; path: string; name: string }[];
  board: Board;
  columns: Column[];
  tasks: Card[];
  labels: Named[];
};
export type Action =
  | "check.add"
  | "check.toggle"
  | "check.remove"
  | "comment.add"
  | "file.add"
  | "board.create"
  | "board.rename"
  | "column.create"
  | "column.edit"
  | "column.move"
  | "column.delete"
  | "task.create"
  | "task.edit"
  | "task.delete"
  | "task.move"
  | "task.archive"
  | "task.restore"
  | "label.create";
export type Command = {
  operationId: string;
  accountId: string;
  workspaceId: string;
  boardId: string;
  entityId: string;
  baseVersion: number;
  action: Action;
  payload: Record<string, unknown>;
};
const labels = {
  boards: ["Papan", "Boards"],
  newBoard: ["Buat papan", "Create board"],
  rename: ["Ubah nama", "Rename"],
  empty: ["Belum ada papan.", "No boards yet."],
  my: ["Tugas saya", "My tasks"],
  none: ["Belum ada tugas.", "No tasks yet."],
  add: ["Tambah tugas", "Add task"],
  column: ["Kolom", "Column"],
  newColumn: ["Tambah kolom", "Add column"],
  done: ["Menandai tugas selesai", "Marks tasks complete"],
  edit: ["Sunting", "Edit"],
  save: ["Simpan", "Save"],
  remove: ["Hapus", "Delete"],
  confirm: ["Hapus item ini?", "Delete this item?"],
  archive: ["Arsipkan", "Archive"],
  restore: ["Pulihkan", "Restore"],
  archived: ["Arsip", "Archived"],
  title: ["Judul", "Title"],
  description: ["Deskripsi", "Description"],
  start: ["Tanggal mulai", "Start date"],
  due: ["Tenggat", "Due date"],
  priority: ["Prioritas", "Priority"],
  low: ["Rendah", "Low"],
  normal: ["Normal", "Normal"],
  high: ["Tinggi", "High"],
  urgent: ["Mendesak", "Urgent"],
  labels: ["Label", "Labels"],
  newLabel: ["Buat label", "Create label"],
  people: ["Penanggung jawab", "Assignees"],
  all: ["Semua", "All"],
  search: ["Cari tugas", "Search tasks"],
  sort: ["Urutkan", "Sort"],
  manual: ["Manual", "Manual"],
  move: ["Pindahkan", "Move"],
  before: ["Sebelum", "Before"],
  end: ["Paling akhir", "Last"],
  close: ["Tutup", "Close"],
  disabled: [
    "Papan dinonaktifkan. Pemilik dapat mengaktifkannya di pengaturan.",
    "Boards are disabled. The owner can enable them in settings.",
  ],
  pending: ["Menyimpan…", "Saving…"],
  error: ["Gagal menyimpan. Coba lagi.", "Could not save. Try again."],
  refresh: ["Muat ulang", "Reload"],
  denied: [
    "Akses ditolak. Muat ulang untuk memeriksa izin.",
    "Access denied. Reload to check permissions.",
  ],
  conflict: [
    "Papan berubah. Salin perubahan Anda sebelum memuat ulang.",
    "Board changed. Copy your edits before reloading.",
  ],
  blocked: [
    "Sisakan satu kolom. Pindahkan semua tugas termasuk arsip sebelum menghapus kolom.",
    "Keep one column. Move all tasks including archived tasks before deleting a column.",
  ],
  invalid: [
    "Periksa nama, tanggal, label dan anggota aktif.",
    "Check names, dates, labels and active members.",
  ],
  duplicate: ["Nama atau ID sudah digunakan.", "Name or ID already in use."],
  clear: ["Hapus filter", "Clear filters"],
  offline: [
    "Luring. Sambungkan kembali sebelum menyunting.",
    "Offline. Reconnect to edit.",
  ],
  drag: ["Seret", "Drag"],
  left: ["Kiri", "Left"],
  right: ["Kanan", "Right"],
  hint: [
    "Gunakan urutan manual tanpa filter untuk menyeret.",
    "Use manual order without filters to drag.",
  ],
  readonly: ["Hanya baca", "Read only"],
  name: ["Nama", "Name"],
  noMatches: ["Tidak ada hasil.", "No matches."],
  keys: [
    "Tekan spasi, gunakan tombol panah, lalu spasi untuk meletakkan atau Escape untuk batal.",
    "Press Space, use arrows, then Space to drop or Escape to cancel.",
  ],
  cancel: ["Dibatalkan", "Cancelled"],
  dropped: ["Diletakkan", "Dropped"],
  removed: ["Mantan anggota", "Former member"],
} as const;
export const priorities = ["low", "normal", "high", "urgent"] as const;
export const copy = (locale: string) => (key: keyof typeof labels) =>
  labels[key][locale === "en" ? 1 : 0];
export type Translate = ReturnType<typeof copy>;
