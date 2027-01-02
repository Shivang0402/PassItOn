import type { Types } from "mongoose";
import { renderEmail, type Message } from "./emailTemplate.ts";
import User from "../models/User.ts";
import Notification from "../models/Notification.ts";
import { sendEmail } from "./mail.ts";

type Id = Types.ObjectId | string;
type Exchange = { owner: Id; claimedBy?: Id | null; title: string };
type Audience = { ids: Id[] } | { staffExcept: Id[] };

const line = (value: string) => value.replace(/\s+/g, " ").trim();
const title = (value: string) => line(value).slice(0, 120);
const terms = (amount: number) => (amount === 0 ? "Donation" : "INR " + amount.toFixed(2));

async function notify(collegeId: string, audience: Audience, message: () => Message) {
  try {
    const filter =
      "ids" in audience
        ? { _id: { $in: audience.ids }, verificationStatus: "verified" as const }
        : {
            _id: { $nin: audience.staffExcept },
            verificationStatus: "verified" as const,
            role: { $in: ["admin" as const, "moderator" as const] },
          };
    const recipients = await User.find({ collegeId, isEmailVerified: true, ...filter })
      .select("email")
      .lean();
    const event = message();
    if (event.page && recipients.length) {
      const { heading, text, page } = event;
      const details = Object.entries(event.details ?? {}).map(([key, value]) => key + ": " + value);
      await Notification.insertMany(
        recipients.map((user) => ({
          collegeId,
          recipient: user._id,
          heading,
          text,
          page,
          details,
        })),
      ).catch(() => console.warn("Unable to save PassItOn notifications"));
    }
    const mail = renderEmail(event);
    for (const user of recipients) {
      void sendEmail(user.email, mail).catch(() =>
        console.warn("PassItOn email delivery failed", mail.subject),
      );
    }
  } catch {
    console.warn("Unable to prepare PassItOn notification");
  }
}

function both(collegeId: string, item: Exchange, message: () => Message) {
  if (!item.claimedBy) return;
  return notify(collegeId, { ids: [item.owner, item.claimedBy] }, message);
}

export function listing(collegeId: string, item: Exchange, approved: boolean, reason: string) {
  return notify(collegeId, { ids: [item.owner] }, () => ({
    subject: approved ? "PassItOn listing approved" : "PassItOn listing rejected",
    heading: approved ? "Your listing is live" : "Your listing needs changes",
    warning: !approved,
    details: { Listing: title(item.title), ...(!approved && { Reason: line(reason) }) },
    text: approved
      ? "Students at your college can now find your listing and send requests."
      : "Edit your listing to address the review feedback and submit it again.",
    page: "My listings",
  }));
}

export function request(collegeId: string, item: Exchange, amount: number) {
  return notify(collegeId, { ids: [item.owner] }, () => ({
    subject: "New request for your PassItOn listing",
    heading: amount === 0 ? "New request for your free listing" : "You received an offer",
    details: { Listing: title(item.title), Offer: terms(amount) },
    text: "Review the request in PassItOn. Your listing stays available until you accept an offer.",
    page: "Requests",
  }));
}

export function counter(collegeId: string, recipient: Id, listing: string, amount: number) {
  return notify(collegeId, { ids: [recipient] }, () => ({
    subject: "New PassItOn counteroffer",
    heading: "You received a counteroffer",
    details: { Listing: title(listing), Counteroffer: terms(amount) },
    text: "Review the latest terms before you respond.",
    page: "Requests",
  }));
}

export function reserved(collegeId: string, item: Exchange, amount: number, deadline: Date) {
  return both(collegeId, item, () => ({
    subject: "PassItOn reservation confirmed",
    heading: "Reservation confirmed",
    details: {
      Listing: title(item.title),
      "Agreed terms": terms(amount),
      "Book by": deadline.toUTCString(),
    },
    text: "The seller proposes handover times at a campus desk. The buyer must book one before the deadline.",
    page: "Exchanges",
  }));
}

type Desk = { name: string; location: string; timeZone: string };
export function booked(
  collegeId: string,
  item: Exchange,
  desk: Desk,
  slot: { startsAt: Date; endsAt: Date },
  moved: boolean,
) {
  return both(collegeId, item, () => {
    const time = new Intl.DateTimeFormat("en-IN", {
      timeZone: desk.timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
    return {
      subject: moved ? "PassItOn appointment rescheduled" : "PassItOn appointment confirmed",
      heading: moved ? "Appointment rescheduled" : "Appointment confirmed",
      details: {
        Listing: title(item.title),
        [moved ? "New time" : "Time"]:
          time.formatRange(slot.startsAt, slot.endsAt) + " (" + desk.timeZone + ")",
        Desk: line(desk.name),
        Location: line(desk.location),
      },
      text: "Both participants should check in at the desk at the scheduled time.",
      page: "Exchanges",
    };
  });
}

export function cancelled(collegeId: string, item: Exchange) {
  return both(collegeId, item, () => ({
    subject: "PassItOn reservation cancelled",
    heading: "Reservation cancelled",
    details: { Listing: title(item.title) },
    text: "Any associated desk appointment has been released. You no longer need to check in.",
    page: "Exchanges",
  }));
}

export function completed(collegeId: string, item: Exchange, reference: string) {
  return both(collegeId, item, () => ({
    subject: "PassItOn handover completed",
    heading: "Handover complete",
    details: { Listing: title(item.title), Reference: reference },
    text: "Keep this reference for your records. Sign in to view your private handover record.",
    page: "Exchanges",
  }));
}

export async function reported(collegeId: string, item: Exchange, reference: Id) {
  if (!item.claimedBy) return;
  await Promise.all([
    both(collegeId, item, () => ({
      subject: "PassItOn exchange paused",
      heading: "Exchange paused",
      warning: true,
      details: { Listing: title(item.title) },
      text: "An issue was reported. Wait for staff to resolve it before handing over the item or making any payment.",
      page: "Exchanges",
    })),
    notify(collegeId, { staffExcept: [item.owner, item.claimedBy] }, () => ({
      subject: "PassItOn issue awaiting review",
      heading: "An issue needs your review",
      details: { Reference: String(reference) },
      text: "A campus exchange is on hold. Sign in to the staff issue queue to review the report.",
      page: "Staff issues",
    })),
  ]);
}

export function resolved(collegeId: string, item: Exchange, outcome: "cancel" | "resume") {
  return both(collegeId, item, () => ({
    subject: "PassItOn issue resolved",
    heading: "Staff resolved the issue",
    details: {
      Listing: title(item.title),
      Decision: outcome === "cancel" ? "Reservation cancelled" : "Exchange can resume",
    },
    text:
      (outcome === "cancel"
        ? "Any desk appointment was cancelled."
        : "Check your appointment status before meeting.") + " Sign in to read the decision.",
    page: "Exchanges",
  }));
}
