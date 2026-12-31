import { useState } from "react";

export function hasPhoto(src: string) {
  return Boolean(src) && src !== "../assets/sheet container.avif";
}

export function ListingImage({
  src,
  alt = "",
  className,
}: {
  src: string;
  alt?: string;
  className?: string;
}) {
  const [broken, setBroken] = useState("");
  const fallback = !hasPhoto(src) || broken === src;
  return (
    <img
      className={className}
      alt={alt}
      loading="lazy"
      src={fallback ? "/assets/no-photo.svg" : src}
      onError={() => setBroken(src)}
    />
  );
}
