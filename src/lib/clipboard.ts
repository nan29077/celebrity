/** 글을 복사한다. 클립보드 권한이 없거나 http 주소로 연 화면에서는 예전 방식으로 복사한다. 실패하면 false */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    // 열려 있는 dialog 밖의 입력칸은 선택할 수 없으므로 그 안에 넣는다.
    ([...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body).append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  }
}
