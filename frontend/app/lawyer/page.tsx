import { redirect } from "next/navigation";

// The portal's home. Only the profile for now; a dashboard (requests,
// upcoming consultations) can take this route later.
export default function LawyerIndexPage() {
  redirect("/lawyer/profile");
}
