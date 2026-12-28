import type { Listing } from "../types/marketplace";
import { ListingForm } from "./ListingForm";

type ListProps = {
  rows: Listing[];
  owned?: boolean;
  editing: string;
  busy: boolean;
  setEditing: (id: string) => void;
  saved: (text: string) => void;
  receive: (id: string) => void;
};

export function ListingList({ rows, owned, editing, busy, setEditing, saved, receive }: ListProps) {
  return <section className="section">
    <div className="section-header"><h2>{owned ? "My listings" : "Claimed items"} ({rows.length})</h2></div>
    <div className="account-item-list">
      {!rows.length && <p>No items yet.</p>}
      {rows.map(item => editing === item._id ?
        <ListingForm key={item._id} item={item} done={() => saved("Listing updated.")} cancel={() => setEditing("")} /> :
        <article key={item._id} className="account-item">
          <div className="account-photo"><img src={item.imageUrl} alt={item.title} /></div>
          <div className="account-content">
            <h3 className="account-title">{item.title}</h3>
            <p className="account-description">{item.description}</p>
            <div className="account-meta">
              <span>INR {item.price}</span><span>{item.status}</span>
              <span>{owned ? item.claimedByName && "Claimed by " + item.claimedByName : "Owner: " + item.ownerName}</span>
            </div>
          </div>
          {owned && item.status === "available" &&
            <button className="account-action-btn account-edit-btn" onClick={() => setEditing(item._id)}>Edit</button>}
          {owned && item.status === "claimed" &&
            <button className="account-action-btn account-receive-btn" disabled={busy} onClick={() => receive(item._id)}>Mark received</button>}
        </article>)}
    </div>
  </section>;
}
