import nodemailer from "nodemailer";
import { BRAND_NAME } from "./brand";

/** 메일의 링크는 요청 주소가 아니라 설정한 주소로 만든다. 요청 주소는 보내는 쪽이 바꿀 수 있다. */
const siteUrl = () => (process.env.NEXT_PUBLIC_CELEBRITY_URL ?? "").replace(/\/+$/, "");

/** 메일 서버가 설정되어 있는지. 없으면 관리자가 재설정 링크를 직접 전달한다. */
export function mailReady(): boolean {
  return !!(process.env.CELEBRITY_SMTP_URL && process.env.CELEBRITY_MAIL_FROM && siteUrl());
}

export async function sendLinkMail(to: string, mail: { subject: string; text: string; path: string }): Promise<boolean> {
  if (!mailReady()) return false;
  try {
    const transport = nodemailer.createTransport(process.env.CELEBRITY_SMTP_URL);
    await transport.sendMail({
      from: process.env.CELEBRITY_MAIL_FROM,
      to: { name: "", address: to },
      subject: `[${BRAND_NAME}] ${mail.subject}`,
      text: `안녕하세요. ${BRAND_NAME}입니다.\n\n${mail.text}\n\n${siteUrl()}${mail.path}\n\n직접 요청하지 않았다면 이 메일을 무시해 주세요.`,
    });
    return true;
  } catch (error) {
    console.error("메일 발송 실패:", error);
    return false;
  }
}
