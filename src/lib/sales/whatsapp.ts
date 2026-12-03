import type { WAMessage, WAMessageContent } from "@whiskeysockets/baileys";
/** Never treat opaque @lid identifiers as telephone numbers. */
export function phoneFromJid(jid: string | null | undefined): string | null {
  if (!jid?.endsWith("@s.whatsapp.net")) return null;
  const number = jid.split("@")[0].split(":")[0];
  return /^[1-9]\d{8,14}$/.test(number) ? number : null;
}
export function messageText(msg: WAMessage): string {
  let content: WAMessageContent | null | undefined = msg.message;
  for (let depth = 0; content && depth < 5; depth++) {
    const nested =
      content.ephemeralMessage?.message ??
      content.viewOnceMessage?.message ??
      content.viewOnceMessageV2?.message ??
      content.documentWithCaptionMessage?.message;
    if (!nested) break;
    content = nested;
  }
  return (
    content?.conversation ??
    content?.extendedTextMessage?.text ??
    (content?.imageMessage
      ? "[Gambar — buka di WhatsApp]"
      : content?.audioMessage
        ? "[Pesan suara — buka di WhatsApp]"
        : content?.videoMessage
          ? "[Video — buka di WhatsApp]"
          : content?.documentMessage
            ? "[Dokumen — buka di WhatsApp]"
            : "[Pesan nonteks — buka di WhatsApp]")
  ).slice(0, 10000);
}
