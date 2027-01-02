export type Offer = { author: string; amount: number; at: string };
export type Trade = {
  _id: string;
  buyer: string;
  buyerName: string;
  state: string;
  version: number;
  offers: Offer[];
  acceptedAt?: string;
  expiresAt?: string;
  appointmentId?: string;
  frozen?: boolean;
};
export type Thread = {
  itemId: string;
  title?: string;
  imageUrl?: string;
  seller: boolean;
  requests: Trade[];
};
export type Desk = {
  _id: string;
  name: string;
  location: string;
  timeZone: string;
  weekdays: number[];
  opensAt: string;
  closesAt: string;
};
export type Slot = {
  _id: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  remaining: number;
};
export type Appointment = {
  _id: string;
  startsAt: string;
  endsAt: string;
  deskId: string;
  slotId: string;
};
export type Schedule = {
  appointment: Appointment | null;
  slotIds: string[];
  frozen: boolean;
  scheduleBy: string | null;
};
export type Handover = {
  reference: string;
  exchangeId: string;
  title: string;
  buyer: string;
  seller: string;
  deskId: string;
  startsAt: string;
  endsAt: string;
  agreedPrice: number;
  next: string;
  buyerAt?: string;
  sellerAt?: string;
  inspectedAt?: string;
  paymentAcknowledgedAt?: string;
  possessionConfirmedAt?: string;
  completedAt?: string;
};
