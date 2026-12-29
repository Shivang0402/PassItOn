import type { Types } from "mongoose";
import User from "../models/User.ts";
import { sendEmail } from "./mail.ts";

type Id = Types.ObjectId | string;
type Exchange = { owner: Id; claimedBy?: Id | null; title: string };
type Audience = { ids: Id[]; verificationDecision?: boolean } | { staffExcept: Id[] };
type Message = { subject: string; text: string };

const line = (value: string) => value.replace(/\s+/g, " ").trim();
const title = (value: string) => '"' + line(value).slice(0, 120) + '"';
const terms = (amount: number) => amount === 0 ? "Donation" : "INR " + amount.toFixed(2);

// Resolve recipients in the originating college. Never wait for Brevo on the HTTP path.
async function notify(collegeId: string, audience: Audience, message: () => Message) {
  try {
    const filter = "ids" in audience
      ? { _id: { $in: audience.ids }, ...(!audience.verificationDecision && { verificationStatus: "verified" as const }) }
      : { _id: { $nin: audience.staffExcept }, verificationStatus: "verified" as const,
          role: { $in: ["admin" as const, "moderator" as const] } };
    const recipients = await User.find({ collegeId, isEmailVerified: true, ...filter }).select("email").lean();
    const { subject, text } = message();
    for (const user of recipients) {
      void sendEmail(user.email, subject, text)
        .catch(() => console.warn("PassItOn email delivery failed", subject));
    }
  } catch {
    console.warn("Unable to prepare PassItOn notification");
  }
}

function both(collegeId: string, item: Exchange, message: () => Message) {
  if (!item.claimedBy) return;
  return notify(collegeId, { ids: [item.owner, item.claimedBy] }, message);
}

export function membership(collegeId: string, member: Id, approved: boolean, reason: string) {
  return notify(collegeId, { ids: [member], verificationDecision: true }, () => approved
    ? { subject: "PassItOn college verification approved", text: "Your college membership is verified. Sign in to browse or list items." }
    : { subject: "PassItOn college verification rejected", text: "Your verification was declined. Reason: " + line(reason) + "\nSign in to request another review." });
}

export function listing(collegeId: string, item: Exchange, approved: boolean, reason: string) {
  return notify(collegeId, { ids: [item.owner] }, () => approved
    ? { subject: "PassItOn listing approved", text: title(item.title) + " is now available in your college marketplace." }
    : { subject: "PassItOn listing rejected", text: title(item.title) + " needs changes. Reason: " + line(reason) + "\nEdit the listing to resubmit it." });
}

export function request(collegeId: string, item: Exchange, amount: number) {
  return notify(collegeId, { ids: [item.owner] }, () => ({
    subject: "New request for your PassItOn listing",
    text: (amount === 0 ? "A student requested your free listing " : "A student offered " + terms(amount) + " for ") +
      title(item.title) + ".\n\nSign in to PassItOn to review the request. The item is still available until an offer is accepted.",
  }));
}

export function counter(collegeId: string, recipient: Id, listing: string, amount: number) {
  return notify(collegeId, { ids: [recipient] }, () => ({
    subject: "New PassItOn counteroffer",
    text: "You received a counteroffer of " + terms(amount) + " for " + title(listing) + ". Sign in to review the latest terms.",
  }));
}

export function reserved(collegeId: string, item: Exchange, amount: number, deadline: Date) {
  return both(collegeId, item, () => ({
    subject: "PassItOn reservation confirmed",
    text: title(item.title) + " is reserved. " + terms(amount) +
      ". The seller proposes desk slots and the buyer books one by " + deadline.toUTCString() + ".",
  }));
}

type Desk = { name: string; location: string; timeZone: string };
export function booked(collegeId: string, item: Exchange, desk: Desk, slot: {startsAt: Date; endsAt: Date}, moved: boolean) {
  return both(collegeId, item, () => {
    const time = new Intl.DateTimeFormat("en-IN", { timeZone: desk.timeZone, dateStyle: "medium", timeStyle: "short" });
    return {
      subject: moved ? "PassItOn appointment rescheduled" : "PassItOn appointment confirmed",
      text: title(item.title) + "\n" + line(desk.name) + ", " + line(desk.location) + "\n" +
        time.formatRange(slot.startsAt, slot.endsAt) + " (" + desk.timeZone + ").\nBoth participants should check in at the desk.",
    };
  });
}

export function cancelled(collegeId: string, item: Exchange) {
  return both(collegeId, item, () => ({
    subject: "PassItOn reservation cancelled",
    text: "The reservation for " + title(item.title) + " has been cancelled. Any associated desk appointment has been released.",
  }));
}

export function completed(collegeId: string, item: Exchange, reference: string) {
  return both(collegeId, item, () => ({
    subject: "PassItOn handover completed",
    text: "The handover of " + title(item.title) + " is complete. Reference: " + reference + ". Sign in to view your private record.",
  }));
}

export async function reported(collegeId: string, item: Exchange, reference: Id) {
  if (!item.claimedBy) return;
  await Promise.all([
    both(collegeId, item, () => ({
      subject: "PassItOn exchange paused",
      text: "An issue was reported for " + title(item.title) + ". Pause the handover and any payment until staff resolve it.",
    })),
    notify(collegeId, { staffExcept: [item.owner, item.claimedBy] }, () => ({
      subject: "PassItOn issue awaiting review",
      text: "A college exchange needs review. Sign in to the staff issue queue. Reference: " + reference,
    })),
  ]);
}

export function resolved(collegeId: string, item: Exchange, outcome: "cancel" | "resume") {
  return both(collegeId, item, () => ({
    subject: "PassItOn issue resolved",
    text: "Staff reviewed the issue for " + title(item.title) + ". " +
      (outcome === "cancel" ? "The reservation and any appointment were cancelled." : "The exchange can resume. Check your appointment status.") +
      " Sign in to read the decision.",
  }));
}
