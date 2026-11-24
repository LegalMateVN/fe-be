import { splitBold } from "@/lib/guide";

// A guide sentence with its **bold** button and menu names.
export function GuideText({ text }: { text: string }) {
  return (
    <>
      {splitBold(text).map((part, index) =>
        typeof part === "string" ? (
          part
        ) : (
          <strong key={index} className="font-semibold text-foreground">
            {part.bold}
          </strong>
        ),
      )}
    </>
  );
}
