export type Profile = {
  id: string;
  name: string;
  email: string;
  college: string;
  course: string;
  graduationYear: number;
  verificationStatus: "unverified" | "review" | "verified" | "rejected";
  verificationReason?: string;
  role: "student" | "moderator" | "admin";
};

export type Listing = {
  _id: string;
  title: string;
  description: string;
  price: number;
  imageUrl: string;
  imageUrls?: string[];
  condition?: string;
  defects?: string;
  owner: string;
  ownerName: string;
  claimedByName?: string;

  status: "available" | "claimed" | "received" | "frozen";
  moderationStatus: "approved" | "pending" | "rejected";
  rejectionReason?: string;
  revision: number;
  createdAt?: string;
  reservationId?: string;
};
