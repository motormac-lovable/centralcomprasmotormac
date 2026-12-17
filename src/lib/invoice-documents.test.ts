import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { signed } = vi.hoisted(() => ({ signed: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ createSignedUrl: signed }) } },
}));
import { openInvoiceFile } from "./invoice-documents";

describe("visualização e download de faturamento", () => {
  const preview = { opener: {}, location: { replace: vi.fn() }, close: vi.fn() };
  const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
  const open = vi.fn();
  const fetchFile = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    open.mockReturnValue(preview);
    signed.mockResolvedValue({ data: { signedUrl: "https://files.example/nota.pdf" }, error: null });
    fetchFile.mockResolvedValue({ ok: true, blob: async () => new Blob(["pdf"]) });
    vi.stubGlobal("window", { open });
    vi.stubGlobal("document", { createElement: () => link, body: { appendChild: vi.fn() } });
    vi.stubGlobal("fetch", fetchFile);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:documento");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("abre a aba antes de aguardar o link e remove o vínculo com a janela original", async () => {
    const task = openInvoiceFile("card/nf/nota.pdf", "nota.pdf", false);
    expect(open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(open.mock.invocationCallOrder[0]).toBeLessThan(signed.mock.invocationCallOrder[0]!);
    await task;
    expect(preview.opener).toBeNull();
    expect(preview.location.replace).toHaveBeenCalledWith("https://files.example/nota.pdf");
  });
  it.each(["nota.pdf", "boleto.pdf"])("baixa %s como arquivo local com nome preservado", async (name) => {
    await openInvoiceFile(`card/nf/${name}`, name, true);
    expect(open).not.toHaveBeenCalled();
    expect(fetchFile).toHaveBeenCalledWith("https://files.example/nota.pdf");
    expect(link.href).toBe("blob:documento");
    expect(link.download).toBe(name);
    expect(link.click).toHaveBeenCalledOnce();
    expect(link.remove).toHaveBeenCalledOnce();
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:documento");
  });
  it("fecha a aba e informa a recusa de acesso", async () => {
    signed.mockResolvedValue({ data: null, error: { message: "denied" } });
    await expect(openInvoiceFile("card/nf/nota.pdf", "nota.pdf", false)).rejects.toThrow("permissão");
    expect(preview.close).toHaveBeenCalledOnce();
  });
  it("informa bloqueio de abas sem solicitar o documento", async () => {
    open.mockReturnValue(null);
    await expect(openInvoiceFile("card/nf/nota.pdf", "nota.pdf", false)).rejects.toThrow("Permita");
    expect(signed).not.toHaveBeenCalled();
  });
  it("não salva uma resposta de erro como documento", async () => {
    fetchFile.mockResolvedValue({ ok: false });
    await expect(openInvoiceFile("card/boleto/boleto.pdf", "boleto.pdf", true)).rejects.toThrow("baixar");
    expect(link.click).not.toHaveBeenCalled();
  });
});