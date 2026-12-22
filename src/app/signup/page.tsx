import { AccountCard } from "@/components/layout/account-card";
import { SignupForm } from "./signup-form";

export const metadata = { title: "회원가입" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ role?: string; ref?: string }> }) {
  const { role, ref } = await searchParams;
  return (
    <AccountCard>
      <SignupForm role={role} referral={ref} />
    </AccountCard>
  );
}
