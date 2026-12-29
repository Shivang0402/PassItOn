import { useState } from "react";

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
  const fallback = !src || broken === src || src === "../assets/sheet container.avif";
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
