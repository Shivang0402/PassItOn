import { ListingImage } from "../../components/ListingImage";
import { Gallery, photosOf } from "../../components/Gallery";
import { useEffect, useRef, useState } from "react";
import { price } from "../../components/Common";
import { api } from "../../services/api";
import { useAction } from "../../hooks/useAction";
import type { Listing } from "../../types/marketplace";

type Props = { item?: Listing; done: () => void; cancel?: () => void };
export function ListingForm({ item, done, cancel }: Props) {
  const [title, setTitle] = useState(item?.title || "");
  const [amount, setAmount] = useState(item?.price?.toString() || "");
  const [free, setFree] = useState(item?.price === 0);
  const [photos, setPhotos] = useState<{ url: string; file?: File }[]>(() => photosOf(item).map(url => ({ url })));
  const [photoError, setPhotoError] = useState("");
  const [condition, setCondition] = useState(item?.condition || "");
  const urls = useRef(new Set<string>());
  const { run, busy, error } = useAction();
  useEffect(() => {
    const current = urls.current;
    return () => current.forEach(url => URL.revokeObjectURL(url));
  }, []);

  function add(files: File[]) {
    if (photos.length + files.length > 6) return setPhotoError("Choose up to six photos in total.");
    if (files.some(file => file.size > 5 * 1024 * 1024 || !["image/png","image/jpeg","image/gif"].includes(file.type)))
      return setPhotoError("Each photo must be a JPEG, PNG or GIF up to 5 MB.");
    setPhotoError("");
    setPhotos([...photos, ...files.map(file => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return { file, url };
    })]);
  }

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    if (item) data.set("revision", String(item.revision ?? 0));
    for (const photo of photos) if (photo.file) data.append("image", photo.file);
    data.set("imageOrder", JSON.stringify(photos.map(photo => photo.file ? null : photo.url)));
    if (free) data.set("price", "0");
    if (
      item &&
      !confirm(
        "Save and resubmit? Your listing will be hidden during review and existing requests will close.",
      )
    )
      return;
    await api(item ? "items/" + item._id : "items", item ? "PUT" : "POST", data);
    done();
  }
  return (
    <section className="stack">
      <h1>{item ? "Edit listing" : "List an item"}</h1>
      <div className="split">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            void run(() => submit(form));
          }}
        >
          <label className="upload">
            Photos ({photos.length}/6)
            <small>JPEG, PNG or GIF, up to 5 MB each. Include close-ups of any wear.</small>
            <input type="file" multiple disabled={busy || photos.length === 6}
              accept="image/png,image/jpeg,image/gif" onChange={e => {
                add(Array.from(e.target.files ?? []));
                e.target.value = "";
              }} />
          </label>
          {photoError && <p role="alert">{photoError}</p>}
          {photos.length > 0 && <div className="photo-editor">
            {photos.map((photo,i) => <div key={photo.url}>
              <ListingImage src={photo.url} alt={"Photo " + (i + 1)} />
              {i === 0 ? <strong>Cover</strong> :
                <button type="button" className="secondary" disabled={busy}
                  aria-label={"Make photo " + (i + 1) + " the cover"}
                  onClick={() => setPhotos([photo, ...photos.filter(p => p !== photo)])}>Make cover</button>}
              <button type="button" className="secondary" disabled={busy}
                aria-label={"Remove photo " + (i + 1)} onClick={() => {
                  if (urls.current.delete(photo.url)) URL.revokeObjectURL(photo.url);
                  setPhotos(photos.filter(p => p !== photo));
                  setPhotoError("");
                }}>Remove</button>
            </div>)}
          </div>}
          <label>
            Title
            <input
              required
              name="title"
              placeholder="e.g. Engineering Mathematics"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Description
            <textarea
              name="description"
              rows={4}
              required
              defaultValue={item?.description}
              placeholder="Condition, edition and anything the buyer should know"
            />
          </label>
          <label>Condition
            <select name="condition" required value={condition} onChange={e => setCondition(e.target.value)}>
              <option value="">Select condition</option>
              {["New", "Like new", "Good", "Fair", "Poor"].map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>Wear and defects
            <textarea name="defects" maxLength={500} rows={2} defaultValue={item?.defects}
              placeholder="Describe any damage, missing parts or marks, or say none known." />
          </label>
          <div className="tabs">
            {["Sell", "Donate"].map((label, i) => (
              <button type="button" key={label} aria-pressed={free === !!i} onClick={() => setFree(!!i)}>
                {label}
              </button>
            ))}
          </div>
          {!free && (
            <label>
              Price (₹)
              <input
                name="price"
                required
                type="number"
                step=".01"
                min=".01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )}
          <small>
            Staff review every submission. Leave contact and payment details out of your listing.
          </small>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>{item ? "Save and resubmit" : "Submit for review"}</button>
          {cancel && (
            <button type="button" className="secondary" onClick={cancel}>
              Keep original
            </button>
          )}
        </form>
        <aside className="stack preview">
          <h3>Live preview</h3>
          {photos.length ? <Gallery key={photos[0].url} photos={photos.map(p => p.url)} title={title || "Listing preview"} />
            : <div className="empty">Your photos will appear here</div>}
          {condition && <small>{condition}</small>}
          <h2>{title || "Your item title"}</h2>
          <strong className="money">
            {free ? "Free" : amount ? price(Number(amount)) : "Enter a price"}
          </strong>
        </aside>
      </div>
    </section>
  );
}
