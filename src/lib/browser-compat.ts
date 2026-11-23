/** UUID v4 for identifiers, including browsers on internal HTTP origins. */
export function createBrowserId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Legacy copy path is necessary on non-secure internal HTTP origins. */
export async function copyBrowserText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(value); return; } catch { /* Try synchronous copy. */ }
  }
  const previousFocus = document.activeElement;
  const input = document.createElement("textarea");
  input.value = value;
  input.setAttribute("readonly", "");
  input.className = "fixed top-0 left-0 opacity-0 pointer-events-none";
  // Keep the fallback within the active dialog's focus trap, when present.
  const parent = previousFocus?.closest('[role="dialog"]') ?? document.body;
  parent.appendChild(input);
  try {
    input.select();
    if (!document.execCommand("copy")) throw new Error("Não foi possível copiar.");
  } finally {
    input.remove();
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  }
}