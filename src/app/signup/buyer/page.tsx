import { redirect } from "next/navigation";

export default function BuyerSignup({ searchParams }: { searchParams: { ref?: string } }) {
  const params = new URLSearchParams({ role: "buyer" });
  if (searchParams.ref) params.set("ref", searchParams.ref);
  redirect("/signup?" + params);
}
