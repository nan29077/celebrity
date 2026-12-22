const HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com"];

/** 유튜브 주소에서 영상 ID를 꺼낸다. 유튜브 주소가 아니면 null */
export function youtubeId(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || !HOSTS.includes(url.hostname)) return null;
  const id = url.hostname === "youtu.be" ? url.pathname.split("/")[1]
    : url.searchParams.get("v") ?? url.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)/)?.[1];
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
