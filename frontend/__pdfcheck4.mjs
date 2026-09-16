import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readFile } from "fs/promises";

const path = process.argv[2];
const data = new Uint8Array(await readFile(path));
const pdf = await getDocument({ data }).promise;
console.log("numPages:", pdf.numPages);

for (let i = 1; i <= pdf.numPages; i++) {
  const page = await pdf.getPage(i);
  const textContent = await page.getTextContent();
  const text = textContent.items
    .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : ""))
    .join("")
    .normalize("NFC");
  if (text.includes("đ) Đối với người lần đầu") || text.includes("Điểm này được sửa đổi") || text.includes("d) Nghiêm trị")) {
    console.log(`\n=== page ${i} ===`);
    console.log(text);
  }
}
