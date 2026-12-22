import { redirect } from "next/navigation";

// 이전에 공유된 안내 링크도 구매자용 의뢰 안내로 연결한다.
export default function PreviousGuide() {
  redirect("/video-request");
}
