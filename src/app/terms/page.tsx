import { Guide } from "@/components/guide";
import TermsArticles, { ARTICLES } from "./articles";

export const metadata = {
  title: "서비스 이용약관",
  description: "크레비오 서비스 이용약관",
};

export default function TermsPage() {
  return (
    <Guide path="/terms">
      <div className="guide-legal-title">
        <small className="font-bold text-accent-700">2026년 9월 7일 시행</small>
        <h1>크레비오 서비스 이용약관</h1>
        <p>본 약관은 크레비오의 AI 콘텐츠 제작·구매, SNS 캠페인 배포·광고, 쇼츠 커머스 및 관련 서비스 이용과 가상계좌 결제·수납에 관한 이용조건을 규정합니다.</p>
      </div>
      <div className="guide-legal">
        <nav aria-label="목차" className="guide-toc">
          <strong>목차</strong>
          <ol className="mt-3 space-y-0.5">
            {ARTICLES.map((a) => (
              <li key={a.no}>
                <a href={`#article-${a.no}`}>
                  제{a.no}조 {a.title}
                </a>
              </li>
            ))}
            <li><a href="#addendum">부칙</a></li>
          </ol>
        </nav>
        <div className="guide-articles">
          <TermsArticles />
        </div>
      </div>
    </Guide>
  );
}
