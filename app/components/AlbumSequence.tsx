import type { Photo } from "@/lib/types";
import { albumPhotoSizes, inlinePhoto } from "@/lib/photo-renditions";
import { observePhotoReveal } from "@/lib/scroll-reveal";

export default function AlbumSequence({ photos, paired, onOpen }: {
  photos: Photo[];
  paired: boolean;
  onOpen: (photos: Photo[], index: number) => void;
}) {
  const step = paired ? 2 : 1;
  const frames = [];
  for (let start = 0; start < photos.length; start += step) {
    const group = photos.slice(start, start + step);
    const slot = start / step;
    const portrait = group[0].height > group[0].width;
    const ratios = group.map(p => p.width > 0 && p.height > 0 ? p.width / p.height : 1);
    const total = ratios.reduce((sum, ratio) => sum + ratio, 0);
    const isPair = group.length === 2;
    frames.push(
      <div key={group[0].id} className={`photo-frame frame-${slot % 4}${portrait ? " portrait" : ""}${isPair ? " photo-pair" : ""}`}
        style={isPair ? {
          gridTemplateColumns: ratios.map(ratio => `minmax(0, ${ratio}fr)`).join(" "),
          maxWidth: `calc(${85 * total}vh + var(--pair-gap))`,
        } : undefined}>
        {group.map((photo, offset) => (
          <figure key={photo.id} ref={observePhotoReveal}>
            <button type="button" onClick={() => onOpen(photos, start + offset)}
              aria-label={`View ${photo.title || photo.alt || "photograph"} full screen`}>
              <img {...inlinePhoto(photo, albumPhotoSizes(slot, portrait, ratios[offset] / total))}
                width={photo.width} height={photo.height} decoding="async"
                alt={photo.alt || photo.title} loading={slot === 0 ? "eager" : "lazy"} />
              <span className="expand-mark" aria-hidden="true">↗</span>
            </button>
            {!paired && <figcaption>
              <span>{String(start + 1).padStart(2, "0")} — {photo.title}</span>
              <span>{photo.caption}</span>
            </figcaption>}
          </figure>
        ))}
      </div>
    );
  }
  return <div className="photo-sequence">{frames}</div>;
}
