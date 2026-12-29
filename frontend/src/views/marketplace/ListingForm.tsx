import { ListingImage } from "../../components/ListingImage";
import { useEffect, useState } from "react";
import { price } from "../../components/Common";
import { api } from "../../services/api";
import { useAction } from "../../hooks/useAction";
import type { Listing } from "../../types/marketplace";

type Props = { item?: Listing; done: () => void; cancel?: () => void };
export function ListingForm({ item, done, cancel }: Props) {
  const [title, setTitle] = useState(item?.title || "");
  const [amount, setAmount] = useState(item?.price?.toString() || "");
  const [free, setFree] = useState(item?.price === 0);
  const [image, setImage] = useState("");
  const { run, busy, error } = useAction();
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image);
    },
    [image],
  );

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    const file = data.get("image");
    if (!(file instanceof File) || !file.name) data.delete("image");
    else if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image under 5 MB.");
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
            Add a photo
            <small>One JPEG, PNG or GIF up to 5 MB</small>
            <input
              type="file"
              name="image"
              accept="image/png,image/jpeg,image/gif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                setImage(file ? URL.createObjectURL(file) : "");
              }}
            />
          </label>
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
          {image || item?.imageUrl ? (
            <ListingImage
              className="product"
              src={image || item?.imageUrl || ""}
              alt="Listing preview"
            />
          ) : (
            <div className="empty">Your photo</div>
          )}
          <h2>{title || "Your item title"}</h2>
          <strong className="money">
            {free ? "Free" : amount ? price(Number(amount)) : "Enter a price"}
          </strong>
        </aside>
      </div>
    </section>
  );
}
