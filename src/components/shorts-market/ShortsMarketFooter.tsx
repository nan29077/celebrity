import { Brand } from "@/components/brand";
import Link from "next/link";
import type { ShortsMarketFooterSettings } from "@/lib/schema";

// ── 소셜 플랫폼 아이콘 (lucide-react 라인형) ────────────────────────────────
function InstagramIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
    </svg>
  );
}
function YoutubeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-1.96C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.94 1.96C5.12 20 12 20 12 20s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/>
      <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"/>
    </svg>
  );
}
function TwitterIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/>
    </svg>
  );
}
function FacebookIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>
    </svg>
  );
}
function LinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
    </svg>
  );
}

function SocialIcon({ platform }: { platform: string }) {
  switch (platform.toLowerCase()) {
    case "instagram": return <InstagramIcon />;
    case "youtube": return <YoutubeIcon />;
    case "twitter": case "x": return <TwitterIcon />;
    case "facebook": return <FacebookIcon />;
    default: return <LinkIcon />;
  }
}

interface Props {
  settings: ShortsMarketFooterSettings;
}

export function ShortsMarketFooter({ settings }: Props) {
  const {
    company_name,
    business_number,
    representative,
    address,
    contact,
    email,
    copyright,
    social_links,
  } = settings;

  return (
    <footer className="border-t border-white/10 bg-[#050508] py-10 mt-4">
      <div className="mx-auto max-w-[1600px] px-4">
        {/* 상단: 로고 + 소셜 링크 */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <span className="text-lg font-black tracking-tight select-none">
            <Brand light />
          </span>
          {social_links.length > 0 && (
            <div className="flex items-center gap-3">
              {social_links.map((link, i) => (
                <a
                  key={i}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={link.label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-white/50 transition hover:border-accent-400/40 hover:text-accent-400"
                >
                  <SocialIcon platform={link.platform} />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* 회사 정보 */}
        {business_number && <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/35 mb-5">
          <span>
            <svg className="inline mr-1" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            {company_name}
          </span>
          <span className="hidden sm:inline text-white/15">|</span>
          <span>사업자번호 {business_number}</span>
          <span className="hidden sm:inline text-white/15">|</span>
          <span>대표 {representative}</span>
          <span className="hidden sm:inline text-white/15">|</span>
          <span>
            <svg className="inline mr-1" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
            {address}
          </span>
          <span className="hidden sm:inline text-white/15">|</span>
          <span>
            <svg className="inline mr-1" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 11.9a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.54a16 16 0 0 0 6.55 6.55l.91-.9a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
            </svg>
            문의전화 <a href={`tel:${contact.replace(/[^0-9+]/g, "")}`} className="transition hover:text-accent-400">{contact}</a>
          </span>
          {email && (
            <>
              <span className="hidden sm:inline text-white/15">|</span>
              <span>
                <svg className="inline mr-1" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
                대표메일 <a href={`mailto:${email}`} className="transition hover:text-accent-400">{email}</a>
              </span>
            </>
          )}
        </div>}

        {/* 저작권 + 약관 */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <p className="text-white/25">{copyright}</p>
          <Link href="/terms" className="text-white/40 transition hover:text-accent-400">서비스 이용약관</Link>
        </div>
      </div>
    </footer>
  );
}
