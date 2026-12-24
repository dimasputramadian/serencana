"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { maxReceiptBytes, maxReceiptText, receiptSuggestion, type ReceiptSuggestion } from "./receipt";

type NativeDetector = new () => { detect(image: ImageBitmap): Promise<{ rawValue: string }[]> };

export default function ReceiptReview({ ws, id, allowProvider, apply }: {
  ws: string; id: boolean; allowProvider: boolean; apply: (suggestion: ReceiptSuggestion) => void;
}) {
  const t = (idText: string, en: string) => id ? idText : en;
  const [file, setFile] = useState<File>();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ReceiptSuggestion>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function recognize(provider: boolean) {
    if (!file || busy) return;
    if (file.size > maxReceiptBytes || !["image/jpeg", "image/png"].includes(file.type)) {
      setStatus(t("Pilih JPEG atau PNG hingga 2 MB.", "Choose a JPEG or PNG up to 2 MB."));
      return;
    }
    setBusy(true);
    setStatus("");
    setPreview(undefined);
    try {
      let recognized: string;
      if (provider) {
        const response = await fetch("/api/receipt-ocr/" + ws, {
          method: "POST", headers: { "Content-Type": file.type }, body: file,
        });
        if (response.status === 429) {
          setStatus(t("Kuota OCR penyedia tidak tersedia.", "Provider OCR quota is unavailable."));
          return;
        }
        if (!response.ok) throw Error();
        recognized = (await response.json()).text;
      } else {
        const Detector = (globalThis as typeof globalThis & { TextDetector?: NativeDetector }).TextDetector;
        if (!Detector) {
          setStatus(t("Pemindaian perangkat tidak didukung. Tempel teks atau isi formulir.", "Device scanning is unsupported. Paste text or fill in the form."));
          return;
        }
        const bitmap = await createImageBitmap(file);
        try {
          recognized = (await new Detector().detect(bitmap)).map((result) => result.rawValue).join("\n");
        } finally {
          bitmap.close();
        }
      }
      const cleaned = recognized.slice(0, maxReceiptText);
      setText(cleaned);
      setPreview(receiptSuggestion(cleaned));
      setStatus(cleaned ? "" : t("Teks belum terbaca.", "No text was recognized."));
    } catch {
      setStatus(t("Gagal membaca struk. Anda bisa menempel teks atau mengisi formulir.", "Could not read the receipt. Paste text or fill in the form."));
    } finally {
      setBusy(false);
    }
  }

  return <details className="grid gap-2 rounded-lg border border-border p-3 sm:col-span-2">
    <summary className="cursor-pointer text-primary">{t("Pindai struk", "Scan receipt")}</summary>
    <div className="mt-3 grid gap-2">
      <label>{t("Gambar struk (JPEG atau PNG, maks. 2 MB)", "Receipt image (JPEG or PNG, max 2 MB)")}
        <Input type="file" accept="image/jpeg,image/png" disabled={busy} onChange={(event) => {
          setFile(event.target.files?.[0]);
          setText("");
          setPreview(undefined);
          setStatus("");
        }} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" disabled={!file || busy} onClick={() => void recognize(false)}>{t("Pindai di perangkat", "Scan on this device")}</Button>
        {allowProvider && <Button type="button" variant="secondary" disabled={!file || busy} onClick={() => void recognize(true)}>
          {t("Kirim gambar ke penyedia OCR", "Send image to the OCR provider")}
        </Button>}
      </div>
      <label>{t("Teks struk", "Receipt text")}
        <textarea className="mt-1 block w-full rounded-md border border-control-border bg-background p-2" rows={3}
          maxLength={maxReceiptText} disabled={busy} value={text} onChange={(event) => {
            setText(event.target.value);
            setPreview(undefined);
          }} />
      </label>
      <Button type="button" variant="secondary" className="w-fit" disabled={!text.trim() || busy} onClick={() => setPreview(receiptSuggestion(text))}>
        {t("Tinjau saran", "Review suggestions")}
      </Button>
      {preview && <div className="grid gap-2 rounded-md bg-surface-raised p-3">
        <p>{t("Periksa hasil berikut sebelum mengisi draf.", "Review these results before filling your draft.")}</p>
        <dl className="grid gap-1">
          <div><dt className="inline">{t("Judul", "Title")}</dt><dd className="ml-2 inline">{preview.title ?? "—"}</dd></div>
          <div><dt className="inline">{t("Jumlah (Rp)", "Amount (IDR)")}</dt><dd className="ml-2 inline">{preview.amount ?? "—"}</dd></div>
          <div><dt className="inline">{t("Tanggal", "Date")}</dt><dd className="ml-2 inline">{preview.date ?? "—"}</dd></div>
        </dl>
        <Button type="button" className="w-fit" disabled={!preview.title && !preview.amount && !preview.date} onClick={() => {
          apply(preview);
          setStatus(t("Saran diisi ke draf. Periksa kembali sebelum menyimpan.", "Suggestions filled in the draft. Check them before saving."));
        }}>{t("Gunakan di draf", "Use in draft")}</Button>
      </div>}
      {(status || busy) && <p role="status">{busy ? t("Membaca struk…", "Reading receipt…") : status}</p>}
    </div>
  </details>;
}
