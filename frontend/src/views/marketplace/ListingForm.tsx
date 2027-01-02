import { PhotoEditor, type Photo } from "./PhotoEditor";
import { Gallery, photosOf } from "../../components/Gallery";
import { useState } from "react";
import { price } from "../../components/Common";
import { api } from "../../services/api";
import { useAction } from "../../hooks/useAction";
import type { Listing } from "../../types/marketplace";

type Props = { item?: Listing; done: () => void; cancel?: () => void };
export function ListingForm({ item, done, cancel }: Props) {
  const [title, setTitle] = useState(item?.title || "");
  const [amount, setAmount] = useState(item?.price?.toString() || "");
  const [free, setFree] = useState(item?.price === 0);
  const [photos, setPhotos] = useState<Photo[]>(() => photosOf(item).map((url) => ({ url })));
  const [condition, setCondition] = useState(item?.condition || "");
  const { run, busy, error } = useAction();

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    if (item) data.set("revision", String(item.revision ?? 0));
    for (const photo of photos) if (photo.file) data.append("image", photo.file);
    data.set("imageOrder", JSON.stringify(photos.map((photo) => (photo.file ? null : photo.url))));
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
    <section className="stack listing-form">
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
          <PhotoEditor photos={photos} setPhotos={setPhotos} busy={busy} />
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
          <label>
            Condition
            <select
              name="condition"
              required
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
            >
              <option value="">Select condition</option>
              {["New", "Like new", "Good", "Fair", "Poor"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Wear and defects
            <textarea
              name="defects"
              maxLength={500}
              rows={2}
              defaultValue={item?.defects}
              placeholder="Describe any damage, missing parts or marks, or say none known."
            />
          </label>
          <div className="tabs">
            {["Sell", "Donate"].map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={free === !!i}
                onClick={() => setFree(!!i)}
              >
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
          {photos.length ? (
            <Gallery
              key={photos[0].url}
              photos={photos.map((p) => p.url)}
              title={title || "Listing preview"}
            />
          ) : (
            <div className="empty">Your photos will appear here</div>
          )}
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
