import Image from "next/image";

import { cn } from "@/lib/utils";

// public/brand/logo-mark.png, drawn with the app's icons from the same
// source by mobile/tool/brand_assets.py.
const SRC = "/brand/logo-mark.png";
const RATIO = 146 / 192;

// The red LM logo. Red would vanish on the red header and footer, so by
// default it sits in a white rounded tile, the way the app icon shows it;
// `tile={false}` draws the bare logo for inline use on plain surfaces.
// Always decorative: "LegalMateVN" is written beside it, and that text is
// the accessible name the links are found by (e2e).
export function BrandMark({
  size = 32,
  tile = true,
  className,
}: {
  // The tile's side in px; the logo takes about three quarters of it.
  size?: number;
  tile?: boolean;
  className?: string;
}) {
  const width = Math.round(tile ? size * 0.76 : size);
  const logo = (
    <Image
      src={SRC}
      alt=""
      width={width}
      height={Math.round(width * RATIO)}
      className={tile ? undefined : className}
    />
  );
  if (!tile) return logo;
  return (
    <span
      style={{ width: size, height: size }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-black/5",
        className,
      )}
    >
      {logo}
    </span>
  );
}
