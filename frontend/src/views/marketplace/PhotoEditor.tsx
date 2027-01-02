import { useEffect, useRef, useState } from "react";
import { ListingImage } from "../../components/ListingImage";

const limit = 6;
const formats = ["image/png", "image/jpeg", "image/gif"];

export type Photo = { url: string; file?: File };

type Props = {
  photos: Photo[];
  setPhotos: (photos: Photo[]) => void;
  busy: boolean;
};

export function PhotoEditor({ photos, setPhotos, busy }: Props) {
  const [photoError, setPhotoError] = useState("");
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const current = urls.current;
    return () => current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function add(files: File[]) {
    if (photos.length + files.length > limit)
      return setPhotoError("Choose up to six photos in total.");
    if (files.some((file) => file.size > 5 * 1024 * 1024 || !formats.includes(file.type))) {
      return setPhotoError("Each photo must be a JPEG, PNG or GIF up to 5 MB.");
    }
    const additions = files.map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return { file, url };
    });
    setPhotos([...photos, ...additions]);
    setPhotoError("");
  }

  function remove(photo: Photo) {
    if (urls.current.delete(photo.url)) URL.revokeObjectURL(photo.url);
    setPhotos(photos.filter((p) => p !== photo));
    setPhotoError("");
  }

  return (
    <>
      <label className="upload">
        Photos ({photos.length}/{limit})
        <small>JPEG, PNG or GIF, up to 5 MB each. Include close-ups of any wear.</small>
        <input
          type="file"
          multiple
          disabled={busy || photos.length === limit}
          accept={formats.join(",")}
          onChange={(e) => {
            add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </label>
      {photoError && <p role="alert">{photoError}</p>}
      {photos.length > 0 && (
        <div className="photo-editor">
          {photos.map((photo, i) => (
            <div key={photo.url}>
              <ListingImage src={photo.url} alt={"Photo " + (i + 1)} />
              {i === 0 ? (
                <strong>Cover</strong>
              ) : (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  aria-label={"Make photo " + (i + 1) + " the cover"}
                  onClick={() => setPhotos([photo, ...photos.filter((p) => p !== photo)])}
                >
                  Make cover
                </button>
              )}
              <button
                type="button"
                className="secondary"
                disabled={busy}
                aria-label={"Remove photo " + (i + 1)}
                onClick={() => remove(photo)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
