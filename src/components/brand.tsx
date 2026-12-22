export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className="celebrity-brand" style={{ color: light ? "#fff" : "#241e28" }}>
      <img src="/favicon.svg" width="42" height="42" alt="" />
      셀러브리티
    </span>
  );
}
