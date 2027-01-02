import { useRef, useState } from "react";
import type { Listing } from "../types/marketplace";
import { hasPhoto, ListingImage } from "./ListingImage";
import "../styles/gallery.css";

export function photosOf(item?: Listing) {
  if (!item) return [];
  return item.imageUrls ?? (hasPhoto(item.imageUrl) ? [item.imageUrl] : []);
}

export function Gallery({ photos, title }: { photos: string[]; title: string }) {
  const [selected, select] = useState(0);
  const [zoom, setZoom] = useState(false);
  const viewer = useRef<HTMLDialogElement>(null);
  const index = selected < photos.length ? selected : 0;
  const src = photos[index];
  if (!src)
    return (
      <div className="photo-empty">
        <ListingImage src="" />
        No photos provided
      </div>
    );
  const count = index + 1 + " / " + photos.length;
  const alt = title + ", photo " + (index + 1) + " of " + photos.length;
  function move(step: number) {
    select((index + step + photos.length) % photos.length);
    setZoom(false);
  }
  return (
    <div
      className="gallery"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <button
        type="button"
        className="gallery-main"
        aria-label={"Enlarge " + alt}
        onClick={() => viewer.current?.showModal()}
      >
        <ListingImage src={src} alt={alt} />
        <span aria-live="polite">{count}</span>
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6" />
        </svg>
      </button>
      {photos.length > 1 && (
        <div className="photo-strip">
          {photos.map((url, i) => (
            <button
              type="button"
              key={url}
              aria-pressed={index === i}
              aria-label={"Show photo " + (i + 1)}
              onClick={() => select(i)}
            >
              <ListingImage src={url} />
            </button>
          ))}
        </div>
      )}
      <dialog
        className="photo-viewer"
        ref={viewer}
        aria-label={title + " photos"}
        onClose={() => setZoom(false)}
      >
        <div className="photo-bar">
          <strong aria-live="polite">{count}</strong>
          <button type="button" className="secondary" onClick={() => setZoom(!zoom)}>
            {zoom ? "Fit" : "Zoom in"}
          </button>
          <button type="button" onClick={() => viewer.current?.close()}>
            Close
          </button>
        </div>
        <div className="photo-canvas" key={src + zoom} tabIndex={0}>
          <ListingImage src={src} alt={alt} className={zoom ? "magnified" : ""} />
        </div>
        {photos.length > 1 && (
          <div className="photo-bar">
            <button type="button" className="secondary" onClick={() => move(-1)}>
              &larr; Previous
            </button>
            <button type="button" className="secondary" onClick={() => move(1)}>
              Next &rarr;
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}

export function Condition({ item }: { item: Listing }) {
  return (
    <div className="condition">
      <strong>Condition</strong> {item.condition || "Not specified"}
      <p>
        <strong>Wear and defects</strong> {item.defects || "Not specified by the seller"}
      </p>
    </div>
  );
}
