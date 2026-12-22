"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/form";
import { accountLink, linkedUser } from "../account-link";
import { getCurrentUser, requireAdmin } from "../auth";
import { hashPassword } from "../crypto";
import { getDb, tx } from "../db";
import { loginFailed, loginSucceeded, loginWait } from "../login-limit";
import { mailReady, sendLinkMail } from "../mail";
import { sendVerification } from "../verification";
import { audit } from "../services";

const now = () => new Date().toISOString();
const MAIL_LIMIT = 3;
const EXPIRED = "링크가 만료되었거나 이미 사용되었습니다. 새 링크를 받아 주세요.";

export async function forgotPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!email || email.length > 254) return { ok: false, message: "이메일을 입력하세요." };
  if (!mailReady()) return { ok: false, message: "메일 발송을 준비하고 있습니다. 관리자에게 재설정 링크를 요청해 주세요." };

  const key = `forgot:${email}`;
  const wait = loginWait(key, MAIL_LIMIT);
  if (wait) return { ok: false, message: `메일을 여러 번 요청했습니다. ${wait}분 뒤에 다시 시도해 주세요.` };
  loginFailed(key);

  const user = getDb().profiles.find((p) =>
    p.email.toLowerCase() === email && p.role !== "advertiser" && p.status !== "suspended" && p.status !== "withdrawn");
  // 보내는 시간으로 가입 여부를 추측할 수 없도록 기다리지 않는다.
  if (user) {
    void sendLinkMail(user.email, {
      subject: "비밀번호 재설정",
      text: "아래 링크에서 새 비밀번호를 정해 주세요. 링크는 30분 동안 한 번만 쓸 수 있습니다.",
      path: accountLink("reset", user, 30),
    });
  }
  return { ok: true, message: "가입한 이메일이라면 재설정 링크를 보냈습니다. 메일함과 스팸함을 확인해 주세요." };
}

export async function resetPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const password = String(fd.get("password") || "");
  if (password.length < 8 || password.length > 100) return { ok: false, message: "비밀번호는 8자 이상 100자 이하로 입력하세요." };
  if (password !== fd.get("confirm")) return { ok: false, message: "비밀번호 확인이 일치하지 않습니다." };

  const password_hash = hashPassword(password);
  const email = tx((db) => {
    const user = linkedUser("reset", fd.get("token"), db);
    if (!user) return null;
    user.password_hash = password_hash;
    user.updated_at = now();
    audit(db, { actorId: user.id, action: "reset_password", targetTable: "profiles", targetId: user.id });
    return user.email;
  });
  if (!email) return { ok: false, message: EXPIRED };
  loginSucceeded(email.toLowerCase());
  redirect("/login?reset=1");
}

/** 최고관리자: 메일을 쓸 수 없는 회원에게 전달할 재설정 링크를 만든다. */
export async function createResetLinkAction(userId: string): Promise<{ path: string } | { error: string }> {
  const admin = await requireAdmin();
  const user = getDb().profiles.find((p) => p.id === userId);
  if (!user || user.role === "admin" || user.role === "advertiser") return { error: "링크를 만들 수 없는 계정입니다." };
  if (user.status === "suspended" || user.status === "withdrawn") return { error: "정지되거나 탈퇴한 계정입니다." };
  tx((db) => audit(db, { actorId: admin.id, action: "create_reset_link", targetTable: "profiles", targetId: userId }));
  return { path: accountLink("reset", user, 24 * 60) };
}

export async function resendVerificationAction(): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user || user.email_verified_at) return { ok: false, message: "이미 확인한 이메일입니다." };
  const key = `verify:${user.id}`;
  const wait = loginWait(key, MAIL_LIMIT);
  if (wait) return { ok: false, message: `메일을 여러 번 요청했습니다. ${wait}분 뒤에 다시 시도해 주세요.` };
  loginFailed(key);
  return await sendVerification(user)
    ? { ok: true, message: `${user.email} 주소로 확인 메일을 보냈습니다.` }
    : { ok: false, message: "메일을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
}

export async function verifyEmailAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const done = tx((db) => {
    const user = linkedUser("verify", fd.get("token"), db);
    if (!user) return false;
    user.email_verified_at = user.updated_at = now();
    audit(db, { actorId: user.id, action: "verify_email", targetTable: "profiles", targetId: user.id });
    return true;
  });
  if (!done) return { ok: false, message: EXPIRED };
  revalidatePath("/", "layout");
  return { ok: true, message: "이메일 확인을 마쳤습니다." };
}
