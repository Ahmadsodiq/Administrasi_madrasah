/** Beri awalan #id pada semua selector CSS agar gaya dokumen tidak bocor ke halaman aplikasi. */
export function scopeCss(css: string, root: string) {
  const tanpaMedia = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "");
  return tanpaMedia.replace(/(^|\})\s*([^{}@]+)\{/g, (_m, pre, sel: string) => {
    const hasil = sel
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => (x === "body" || x === "html" ? root : `${root} ${x.replace(/^body\s+/, "")}`));
    return `${pre}\n${hasil.join(",")}{`;
  });
}

