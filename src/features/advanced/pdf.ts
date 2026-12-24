// The standard Courier font uses WinAnsi. Escape Latin characters so stream
// lengths and cross-reference offsets can be measured as ASCII.
function pdfText(value: string) {
  return Array.from(value.normalize("NFC"), (char) => {
    const point = char.codePointAt(0)!;
    if (char === "\\" || char === "(" || char === ")") return "\\" + char;
    if (point >= 32 && point < 127) return char;
    if (point >= 160 && point <= 255) return "\\" + point.toString(8);
    if (/\s/u.test(char)) return " ";
    if (char === "–" || char === "—") return "-";
    return "?";
  }).join("");
}

export function reportPdf(lines: string[]): Uint8Array<ArrayBuffer> {
  const wrapped = lines.flatMap((line) => line.replace(/\s+/gu, " ").match(/.{1,80}/gu) ?? [""]);
  const pages = Math.max(1, Math.ceil(wrapped.length / 49));
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count " + pages + " /Kids [" +
      Array.from({ length: pages }, (_, n) => (4 + n * 2) + " 0 R").join(" ") + "] >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
  ];
  for (let page = 0; page < pages; page++) {
    const content = ["BT /F1 10 Tf 14 TL 48 785 Td"];
    for (const line of wrapped.slice(page * 49, (page + 1) * 49)) {
      content.push("(" + pdfText(line) + ") Tj T*");
    }
    content.push("T* (" + (page + 1) + " / " + pages + ") Tj ET");
    const stream = content.join("\n");
    const streamId = objects.length + 2;
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents " + streamId + " 0 R >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
    );
  }
  const offsets = ["0000000000 65535 f \n"];
  let file = "%PDF-1.4\n";
  for (const [index, object] of objects.entries()) {
    offsets.push(String(file.length).padStart(10, "0") + " 00000 n \n");
    file += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
  }
  const crossReference = file.length;
  file += "xref\n0 " + offsets.length + "\n" + offsets.join("") +
    "trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + crossReference + "\n%%EOF\n";
  return new TextEncoder().encode(file);
}
