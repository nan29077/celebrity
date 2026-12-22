import { redirect } from "next/navigation";

export default async function BuyerSignup(props: { searchParams: Promise<{ ref?: string }> }) {
  const searchParams = await props.searchParams;
  const params = new URLSearchParams({ role: "buyer" });
  if (searchParams.ref) params.set("ref", searchParams.ref);
  redirect("/signup?" + params);
}
