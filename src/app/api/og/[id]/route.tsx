import { renderReportOgImage } from "@/lib/og-card";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const imageResponse = await renderReportOgImage(id);
  imageResponse.headers.set(
    "Cache-Control",
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  );
  return imageResponse;
}
