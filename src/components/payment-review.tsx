"use client";

import { createContext, useContext, type ReactNode } from "react";

const Review = createContext({ active: false, beforeGateway: false, full: false });
export const usePaymentReview = () => useContext(Review).active;
export const useBeforeGateway = () => useContext(Review).beforeGateway;

export const useFullReview = () => useContext(Review).full;

export function PaymentReview({ active, beforeGateway, full, children }: { active: boolean; beforeGateway: boolean; full: boolean; children: ReactNode }) {
  return <Review.Provider value={{ active, beforeGateway, full }}>{children}</Review.Provider>;
}
