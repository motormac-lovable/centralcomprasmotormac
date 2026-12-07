import { describe, expect, it } from "vitest";
import { prepareRawForSmtp } from "./mail-transport.server";

describe("envio manual (SMTP)", () => {
  it("usa o usuário configurado como remetente e entrega a To, Cc e Bcc sem expor Bcc", () => {
    const msg = "From: Central <x@gmail.com>\r\nTo: a@x.com\r\nCc: b@x.com, c@x.com\r\nBcc: d@x.com\r\nSubject: t\r\n\r\ncorpo";
    const r = prepareRawForSmtp(msg, "compras@motormac.com.br");
    expect(r.to).toEqual(["a@x.com", "b@x.com", "c@x.com", "d@x.com"]);
    expect(r.message).toContain("From: Central <compras@motormac.com.br>");
    expect(r.message).not.toContain("Bcc:");
    expect(r.message.endsWith("\r\n\r\ncorpo")).toBe(true);
  });
});
