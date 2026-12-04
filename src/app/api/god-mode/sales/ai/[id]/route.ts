import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { prisma } from "@/lib/db";
import {
  scopedProfile,
  scopedLead,
  readBody,
  salesFailure,
} from "@/lib/sales/repository";
import { inputText, objectInput, SalesError } from "@/lib/sales/model";
import { parseDraft, parseRatings } from "@/lib/sales/ai/models";
import { liveDraftContext } from "@/lib/sales/ai/service";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const run = await prisma.salesAiRun.findUnique({
      where: { id: (await context.params).id },
    });
    if (!run) throw new SalesError("Hasil AI tidak ditemukan.", 404);
    await scopedProfile(auth.session, run.profileId, true);
    if (run.leadId) {
      const lead = await scopedLead(auth.session, run.leadId, true);
      if (lead.profileId !== run.profileId)
        throw new SalesError("Hasil AI tidak ditemukan.", 404);
    }
    const b = objectInput(await readBody(request));
    if (run.status !== "SUCCEEDED")
      throw new SalesError(
        "Hasil belum berhasil; tidak dapat dinilai atau dipakai.",
        409,
      );
    if (b.action === "apply") {
      if (!run.leadId)
        throw new SalesError("Hasil lab tidak dapat diterapkan ke percakapan.");
      const current = await liveDraftContext(auth.session, run.leadId);
      if (current.contextHash !== run.contextHash)
        throw new SalesError(
          "Percakapan atau panduan sudah berubah. Buat draf baru.",
          409,
        );
      const draft = parseDraft(run.output);
      if (draft.action !== "REPLY")
        throw new SalesError(
          "Draf memerlukan keputusan marketing atau penghentian percakapan.",
          409,
        );
      return Response.json(
        { reply: draft.reply },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    let ratings;
    try {
      ratings = parseRatings(b.ratings);
    } catch {
      throw new SalesError(
        "Penilaian wajib lengkap, dengan nilai 1–5 pada tiap kriteria.",
      );
    }
    await prisma.salesAiRun.update({
      where: { id: run.id },
      data: {
        ratings,
        reviewNote: inputText(b.note, "Catatan evaluasi", 1000),
        reviewedBy: auth.session.name,
      },
    });
    return Response.json({ success: true });
  } catch (e) {
    return salesFailure(
      e instanceof Error &&
        !(e instanceof SalesError) &&
        e.message.startsWith("Nilai tiap")
        ? new SalesError(e.message)
        : e,
    );
  }
}
