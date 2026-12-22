import { accountLink } from "./account-link";
import { sendLinkMail } from "./mail";
import type { Profile } from "./schema";

/** 이메일 확인 메일을 보낸다. 메일 서버가 없으면 보내지 않고 false */
export function sendVerification(user: Profile): Promise<boolean> {
  return sendLinkMail(user.email, {
    subject: "이메일 확인",
    text: "아래 링크를 열어 이메일 주소를 확인해 주세요. 링크는 24시간 동안 쓸 수 있습니다.",
    path: accountLink("verify", user, 24 * 60),
  });
}
