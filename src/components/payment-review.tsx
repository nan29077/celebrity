"use client";

import { createContext, useContext, type ReactNode } from "react";

const Review = createContext(false);
export const usePaymentReview = () => useContext(Review);

export function PaymentReview({ active, children }: { active: boolean; children: ReactNode }) {
  return <Review.Provider value={active}>{children}</Review.Provider>;
}
