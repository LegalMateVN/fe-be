import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// U+0300 - U+036F la khoang Unicode "Combining Diacritical Marks".
const COMBINING_DIACRITICS = /[̀-ͯ]/g

// Bo dau tieng Viet de so khop tim kiem tuong doi (vd: "luat" khop "luat").
export function stripDiacritics(text: string): string {
  return text
    .normalize("NFD")
    .replace(COMBINING_DIACRITICS, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
}
