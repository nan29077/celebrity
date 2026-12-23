export const ALERTS_EVENT = "crevio:alerts";

/** 화면을 옮기지 않고 처리한 일이 메뉴 숫자에 바로 반영되게 한다. 브라우저에서만 부른다. */
export const refreshAlerts = () => window.dispatchEvent(new Event(ALERTS_EVENT));
