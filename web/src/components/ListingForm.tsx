import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../services/api";
import type { Listing } from "../types/marketplace";

// Props are inputs from the parent component. Creating a listing needs no item.
// () => void describes a callback that takes no arguments and returns no useful value.
type ListingFormProps = {
  item?: Listing;
  done: () => void;
  cancel?: () => void;
};

export function ListingForm({ item, done, cancel }: ListingFormProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    // FormData.get can return a file, text, or null. Check before reading .size.
    const image = data.get("image");
    if (!(image instanceof File) || !image.name) {
      data.delete("image");
    } else if (image.size > 5 * 1024 * 1024) {
      return setError("Choose an image under 5 MB.");
    }
    setBusy(true);
    setError("");
    try {
      if (item) await api("items/" + item._id, "PUT", data);
      else await api("items", "POST", data);
      form.reset();
      done();
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }
  // item?.title gives undefined when there is no item to edit.
  return <form className="add-item-form" onSubmit={submit}>
    <label className="form-group">Title<input name="title" type="text" defaultValue={item?.title} required /></label>
    <label className="form-group">Description<textarea name="description" rows={3} defaultValue={item?.description} required /></label>
    <label className="form-group">Price (INR, 0 for free)<input name="price" type="number" min="0" step="0.01" defaultValue={item?.price} required /></label>
    <label className="form-group">Photo (optional, up to 5 MB)
      <input name="image" type="file" accept="image/jpeg,image/png,image/gif" />
    </label>
    <button className="auth-btn" disabled={busy}>{item ? "Save changes" : "Create listing"}</button>
    {cancel && <button type="button" disabled={busy} onClick={cancel}>Cancel</button>}
    <p role="alert">{error}</p>
  </form>;
}

