import { redirect } from "next/navigation";

// 수익 현황과 합쳤다. 예전 주소로 들어와도 같은 화면을 연다.
export default function CreatorPointsPage() {
  redirect("/creator/wallet");
}
