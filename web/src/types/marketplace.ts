export type Profile = {
  id: string;
  name: string;
  email: string;
  college: string;
  course: string;
  graduationYear: number;
  verificationStatus: string;
  role: "student" | "moderator" | "admin";
};

export type Listing = {
  _id: string;
  title: string;
  description: string;
  price: number;
  imageUrl: string;
  owner: string;
  ownerName: string;
  // Optional because available listings have no claimant.
  claimedByName?: string;
  // A union (|) limits status to these three strings.
  status: "available" | "claimed" | "received";
};
