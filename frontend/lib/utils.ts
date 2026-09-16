import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// U+0300 - U+036F is the Unicode "Combining Diacritical Marks" range.
const COMBINING_DIACRITICS = /[̀-ͯ]/g

// Strips Vietnamese diacritics for accent-insensitive search matching
// (e.g. "luat" matches "luật").
export function stripDiacritics(text: string): string {
  return text
    .normalize("NFD")
    .replace(COMBINING_DIACRITICS, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
}
