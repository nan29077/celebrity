"use server";

import { accounts, canUseDemo } from "../demo";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { tx, getDb } from "../db";
import { genId, genReferralCode, hashPassword, verifyPassword } from "../crypto";
import { loginFailed, loginSucceeded, loginWait } from "../login-limit";
import { requireUser } from "../auth";
import { setSession, clearSession } from "../session";
import { audit, createReferralRewardRecord } from "../services";
import { withdrawAccount } from "../withdrawal";
import { sendVerification } from "../verification";
import { paymentMode } from "../payment/provider";
import type { Payment, Profile } from "../schema";
import type { ActionState } from "@/components/form";
import { roleHome } from "../routes";

const now = () => new Date().toISOString();

// --- 회원가입 -----------------------------------------------------------
const signupSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).email("올바른 이메일을 입력하세요."),
  password: z.string().min(8, "비밀번호는 8자 이상이어야 합니다.").max(100, "비밀번호는 100자 이하로 입력하세요."),
  name: z.string().trim().min(1, "이름을 입력하세요.").max(40, "이름은 40자 이하로 입력하세요."),
  phone: z.string().max(20, "전화번호를 확인하세요.").optional(),
  role: z.enum(["creator", "buyer"]),
  referral_code: z.string().optional(),
});

export async function signupAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name"),
    phone: (formData.get("phone") as string)?.trim() || undefined,
    role: formData.get("role"),
    referral_code: (formData.get("referral_code") as string)?.trim().toUpperCase() || undefined,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0])] = issue.message;
    }
    return { ok: false, message: "입력값을 확인하세요.", fieldErrors };
  }

  const data = parsed.data;
  const role = data.role;
  if (formData.get("agree") !== "on") {
    const message = "서비스 이용약관과 개인정보 처리 안내에 동의해 주세요.";
    return { ok: false, message, fieldErrors: { agree: message } };
  }

  // 추천인 제도를 쓰는 동안 크리에이터 가입에는 추천인 코드가 필요하다
  if (role === "creator" && !data.referral_code && getDb().settings.referral_system_enabled) {
    return {
      ok: false,
      message: "크리에이터 가입 시 추천인 코드를 입력해야 합니다.",
      fieldErrors: { referral_code: "추천인 코드는 필수입니다." },
    };
  }

  let redirectTo: string | null = null;
  let created: Profile | null = null;
  const result = tx<ActionState>((db) => {
    if (db.profiles.some((p) => p.email.toLowerCase() === data.email)) {
      return { ok: false, message: "이미 가입된 이메일입니다." };
    }

    // 구매자에게는 추천 수당을 받아 출금할 지갑이 없으므로 추천인이 될 수 없다.
    // 추천인 확인 (추천인 제도가 비활성화 상태면 코드 무시)
    let referredBy: Profile | null = null;
    if (data.referral_code && db.settings.referral_system_enabled) {
      referredBy =
        db.profiles.find((p) => p.role !== "advertiser" && p.role !== "buyer" && p.status === "active" && p.referral_code === data.referral_code) ?? null;
      if (!referredBy) {
        return {
          ok: false,
          message: "유효하지 않은 추천인 코드입니다.",
          fieldErrors: { referral_code: "존재하지 않는 코드" },
        };
      }
    }

    // 가입비 설정 확인
    const fee = db.settings.fees[role];
    const needsSignupFee = fee.signup_fee_enabled && fee.signup_fee_amount > 0;

    const user: Profile = {
      id: genId(),
      email: data.email,
      password_hash: hashPassword(data.password),
      name: data.name,
      phone: data.phone ?? null,
      role,
      advertiser_type: null,
      parent_advertiser_id: null,
      referral_code: genReferralCode(),
      referred_by_user_id: referredBy?.id ?? null,
      // 가입비 없음 -> 즉시 active / 있음 -> 결제 대기 pending
      status: needsSignupFee ? "pending" : "active",
      avatar_url: null,
      subscription_active_until: null,
      terms_agreed_at: now(),
      created_at: now(),
      updated_at: now(),
    };
    db.profiles.push(user);

    // 구매자 가입 시 지갑 생성
    if (role === "buyer") {
      if (!db.buyer_wallets) db.buyer_wallets = [];
      db.buyer_wallets.push({
        id: genId(),
        buyer_id: user.id,
        point_balance: 0,
        discount_balance: 0,
        created_at: now(),
        updated_at: now(),
      });
    }

    // 추천 관계 저장 및 수당 생성
    if (referredBy) {
      // 역할별 고정 추천 수당 생성. 가입비가 있으면 결제를 마친 뒤 만든다 (payment/effects.ts).
      const rewardAmount = db.settings.fees[role]?.referral_reward_amount ?? 0;
      if (rewardAmount > 0 && !needsSignupFee) {
        createReferralRewardRecord(db, referredBy.id, user.id, rewardAmount);
      }
      db.referral_relations.push({
        id: genId(),
        referrer_id: referredBy.id,
        referee_id: user.id,
        referral_type: "signup",
        created_at: now(),
      });
    }

    // 가입비 결제 대기 시 payment 레코드 생성
    if (needsSignupFee) {
      const payment: Payment = {
        id: genId(),
        user_id: user.id,
        payment_type: "signup_fee",
        amount: fee.signup_fee_amount,
        status: "pending",
        provider: paymentMode(),
        provider_payment_id: null,
        metadata_json: {},
        created_at: now(),
        paid_at: null,
      };
      db.payments.push(payment);
    }

    audit(db, {
      actorId: user.id,
      action: "signup",
      targetTable: "profiles",
      targetId: user.id,
      after: { role },
    });

    created = user;
    redirectTo = needsSignupFee ? "/payment/activate" : roleHome(role);
    return { ok: true };
  });

  if (result.ok && created) {
    await setSession(created);
    void sendVerification(created);
  }
  if (result.ok && redirectTo) redirect(redirectTo);
  return result;
}

// 어떤 비밀번호와도 맞지 않는 해시. 비밀번호가 없는 계정의 로그인도 이 값으로 막는다.
const NO_PASSWORD = `scrypt:none:${"0".repeat(128)}`;

// --- 로그인 -------------------------------------------------------------
export async function loginAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  if (!email || !password) {
    return { ok: false, message: "이메일과 비밀번호를 입력하세요." };
  }

  const key = email.toLowerCase();
  const wait = loginWait(key);
  if (wait) return { ok: false, message: `로그인 시도가 많아 잠시 멈췄습니다. ${wait}분 뒤에 다시 시도해 주세요.` };

  const { profiles } = getDb();
  // 이전에 대소문자가 섞인 채 저장된 이메일도 찾는다.
  const user = profiles.find((p) => p.email === email) ?? profiles.find((p) => p.email.toLowerCase() === key);
  // 없는 계정도 같은 시간이 걸리게 해 가입 여부를 추측할 수 없게 한다.
  const valid = password.length <= 100 && verifyPassword(password, user?.password_hash || NO_PASSWORD);
  if (!user || user.role === "advertiser" || !valid) {
    loginFailed(key);
    return { ok: false, message: "이메일 또는 비밀번호가 올바르지 않습니다." };
  }
  if (user.status === "suspended") return { ok: false, message: "정지된 계정입니다." };
  if (user.status === "withdrawn") {
    return { ok: false, message: "탈퇴한 계정입니다." };
  }

  loginSucceeded(key);
  await setSession(user);
  if (user.status === "pending") redirect("/payment/activate");
  redirect(roleHome(user.role));
}

// --- 회원 탈퇴 ----------------------------------------------------------
export async function withdrawAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  // 비밀번호가 없는 테스트 계정이 닫히면 계정별 테스트 로그인을 쓸 수 없다.
  if (!user.password_hash) return { ok: false, message: "테스트 계정은 탈퇴할 수 없습니다." };
  if (formData.get("agree") !== "on") return { ok: false, message: "안내 내용을 확인하고 동의해 주세요." };
  const key = `withdraw:${user.id}`;
  const wait = loginWait(key);
  if (wait) return { ok: false, message: `비밀번호를 여러 번 틀렸습니다. ${wait}분 뒤에 다시 시도해 주세요.` };
  const password = String(formData.get("password") || "");
  if (password.length > 100 || !verifyPassword(password, user.password_hash)) {
    loginFailed(key);
    return { ok: false, message: "비밀번호가 올바르지 않습니다." };
  }
  const reason = tx((db) => withdrawAccount(db, user.id));
  if (reason) return { ok: false, message: reason };
  loginSucceeded(key);
  await clearSession();
  revalidatePath("/", "layout");
  redirect("/login?withdrawn=1");
}

// --- 로그아웃 -----------------------------------------------------------
export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/login");
}

// 폼을 거치지 않은 직접 호출에서도 환경, 출처, 계정 역할을 다시 검증한다.
export async function demoLoginAction(form: FormData) {
  if (!await canUseDemo()) redirect("/login");
  const selected = accounts.find((account) => account.id === form.get("account"));
  if (!selected) redirect("/login?error=demo");
  const user = getDb().profiles.find((p) =>
    p.email === selected.id + "@celebrity.test" && p.role === selected.role
      && p.advertiser_type === selected.type && p.status === "active" && !p.password_hash
  );
  if (!user) redirect("/login?error=demo");
  await setSession(user);
  redirect(roleHome(user.role));
}
