// The call window (phase2-data-model.md §4, "Gọi điện trong phiên"): its
// own route group with no header, no footer and no chat dock — it is a
// window opened for one call, not a page of the site. The frame is left
// to the page, which fills the window exactly.
export default function CallLayout({ children }: LayoutProps<"/call">) {
  return <div className="h-dvh overflow-hidden bg-neutral-950">{children}</div>;
}
