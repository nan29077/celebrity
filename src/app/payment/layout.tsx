import { AccountCard } from "@/components/layout/account-card";

export default function PaymentLayout({ children }: { children: React.ReactNode }) {
  return <AccountCard>{children}</AccountCard>;
}
