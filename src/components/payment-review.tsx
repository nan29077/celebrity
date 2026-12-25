"use client";

import { createContext, useContext, type ReactNode } from "react";

const Review = createContext({ active: false, beforeGateway: false });
export const usePaymentReview = () => useContext(Review).active;
export const useBeforeGateway = () => useContext(Review).beforeGateway;

export function PaymentReview({ active, beforeGateway, children }: { active: boolean; beforeGateway: boolean; children: ReactNode }) {
  return <Review.Provider value={{ active, beforeGateway }}>{children}</Review.Provider>;
}
