/**
 * The annotatable surface for artifacts with no picture (notes, links
 * whose site gave no preview). Shared so the editor and the share page
 * lay text out identically: sizes are in container-width units (cqw),
 * so a sticky placed on the third line stays on the third line at any
 * width.
 */
export function TextSurface({
  label,
  title,
  body,
}: {
  label: string | null;
  title: string | null;
  body: string | null;
}) {
  return (
    // cqw resolves against the nearest *ancestor* container, hence two divs.
    <div className="absolute inset-0 overflow-hidden bg-white [container-type:inline-size]">
      <div className="h-full p-[6cqw]">
        {label && <p className="text-[2.2cqw] text-fnt">{label}</p>}
        {title && <p className="mt-[1.5cqw] font-display text-[4.2cqw] font-bold leading-tight text-ink">{title}</p>}
        {body && <p className="mt-[2cqw] whitespace-pre-wrap text-[2.8cqw] leading-relaxed text-ink">{body}</p>}
      </div>
    </div>
  );
}
