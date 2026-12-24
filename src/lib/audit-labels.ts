// 감사 로그에 저장한 작업 코드를 화면에 보일 우리말로 바꾼다. 목록에 없는 코드는 그대로 보여 준다.

const ACTIONS: Record<string, string> = {
  signup: "회원가입", withdraw_account: "회원 탈퇴", change_password: "비밀번호 변경", reset_password: "비밀번호 재설정",
  verify_email: "이메일 확인", create_reset_link: "비밀번호 재설정 링크 발급", set_member_status: "회원 상태 변경",
  verify_channel: "SNS 채널 인증", unverify_channel: "SNS 채널 인증 해제", signup_fee_paid: "가입비 결제", partner_fee_paid: "파트너 멤버십 결제",
  payment_paid: "결제 완료", payment_failed: "결제 실패", payment_cancelled: "결제 취소", payment_refunded: "결제 환불",
  point_deposit_requested: "포인트 충전 입금 신청", live_deposit_requested: "상품 주문 입금 신청", grant_discount: "할인 잔액 지급",
  purchase_shorts_market_item: "숏폼 구매", purchase_video: "독점 영상 구매", refund_purchase: "영상 구매 환불",
  submit_shorts_market: "숏폼 등록", update_shorts_market: "숏폼 수정", set_shorts_file: "숏폼 원본 등록",
  approve_shorts_market: "숏폼 승인", reject_shorts_market: "숏폼 거절·판매 중지",
  create_video: "독점 영상 등록", update_video: "독점 영상 수정", approve_video: "독점 영상 승인", reject_video: "독점 영상 반려·판매 중지",
  pause_sale: "판매 멈춤", resume_sale: "판매 다시 시작",
  studio_request: "셀러 스튜디오 신청", studio_cancel: "셀러 스튜디오 신청 취소", studio_approve: "셀러 스튜디오 승인", studio_reject: "셀러 스튜디오 거절",
  create_campaign: "광고 등록", campaign_publish: "광고 승인·게시", campaign_reject: "광고 반려", complete_campaign: "광고 완료",
  join_participation: "광고 참여 신청", cancel_participation: "광고 참여 취소", submit_work: "광고 결과물 제출",
  participation_approve_accepted: "광고 참여자 선발", participation_approve_video_approved: "광고 영상 승인", participation_approve_completed: "광고 정산 완료",
  participation_reject_video_rejected: "광고 영상·신청 반려", participation_reject_deploy_rejected: "광고 배포·신청 반려",
  approve_custom_request: "맞춤 의뢰 승인", reject_custom_request: "맞춤 의뢰 반려", cancel_custom_request: "맞춤 의뢰 취소",
  accept_application: "의뢰 작업자 선정", approve_delivery: "의뢰 결과물 승인", revision_delivery: "의뢰 수정 요청", ai_story_received: "AI스토리 의뢰 접수",
  create_product: "상품 등록", update_product: "상품 수정", delete_product: "상품 삭제", cafe24_sync: "카페24 연동",
  order_create: "상품 주문", order_ship: "상품 발송", order_status: "주문 상태 변경",
  add_product_category: "상품 카테고리 추가", toggle_product_category: "상품 카테고리 사용 변경", update_cafe24: "카페24 설정 변경", update_ai_story: "AI스토리 설정 변경",
  delete_live: "라이브 방송 삭제",
  request_payout: "출금 신청", payout_approve: "출금 승인", payout_reject: "출금 반려", payout_paid: "출금 지급완료",
  view_resident_id: "주민등록번호 열람", discard_resident_id: "주민등록번호 폐기", release_wallet_tx: "수익 지급가능 처리",
  pay_referral_reward: "추천 수당 지급", cancel_referral_reward: "추천 수당 취소",
  gift_card_issued: "상품권 발행", gift_card_purchased: "상품권 구매", gift_card_voided: "상품권 폐기", gift_card_pin_failed: "상품권 PIN 오류",
  virtual_account_issued: "가상계좌 발급", service_order_created: "이용대금 주문", service_order_paid: "이용대금 결제", service_order_cancelled: "이용대금 취소",
  service_order_refunded: "이용대금 환불", service_order_progress: "이용대금 진행 상태 변경", service_quote_requested: "견적 요청", service_quote_confirmed: "견적 확정",
  service_deposit_confirmed: "이용대금 입금 확인", service_deposit_webhook: "이용대금 입금 알림", service_deposit_unmatched: "확인이 필요한 입금", service_payment_settings_updated: "결제 설정 변경",
  answer_inquiry: "문의 답변", add_category: "카테고리 추가", toggle_category: "카테고리 사용 변경", update_settings: "설정 변경",
  update_fees: "가입비·구독료 변경", update_video_pricing: "영상 제작 단가 변경", update_video_sale: "판매 수수료 변경", update_distribution: "배포 단가 변경",
  update_referral_system: "추천인 제도 변경", update_partner_policy: "파트너 정책 변경",
};

const TARGETS: Record<string, string> = {
  profiles: "회원", settings: "정책 설정", payments: "결제", payout_requests: "출금 신청", wallet_transactions: "수익 내역", buyer_wallets: "구매자 잔액",
  referral_rewards: "추천 수당", ad_campaigns: "광고", campaign_participations: "광고 참여", categories: "카테고리", inquiries: "문의",
  custom_requests: "맞춤 의뢰", custom_video_requests: "제작 의뢰", shorts_market_items: "숏폼", shorts_market_purchases: "숏폼 구매",
  videos: "독점 영상", video_purchases: "독점 영상 구매", products: "상품", product_categories: "상품 카테고리", live_broadcasts: "라이브 방송", product_orders: "상품 주문", gift_cards: "상품권",
  service_orders: "서비스 이용대금", user_virtual_accounts: "가상계좌", social_accounts: "SNS 채널", creator_youtube_channels: "운영 채널",
};

export const auditLabel = (action: string): string => ACTIONS[action] ?? action;
export const auditTarget = (table: string | null): string => (table ? TARGETS[table] ?? table : "-");
