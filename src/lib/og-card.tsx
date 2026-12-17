import { ImageResponse } from "next/og";
import { formatPercent, formatUsd } from "@/lib/format";
import { getPublicReportById } from "@/lib/supabase";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

export const OG_IMAGE_CONTENT_TYPE = "image/png";

/**
 * Generates a 1200x630 dark SaaS Open Graph / Twitter card image using Satori
 * (`ImageResponse` from `next/og`). Uses strictly Flexbox-only inline styles
 * (no CSS Grid) and displays zero PII.
 */
export async function renderReportOgImage(reportId: string): Promise<ImageResponse> {
  const publicReport = await getPublicReportById(reportId);

  if (!publicReport) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px",
            backgroundColor: "#09090B",
            backgroundImage:
              "radial-gradient(circle at 80% 15%, rgba(37, 99, 235, 0.25), transparent 55%)",
            color: "#F8FAFC",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                backgroundColor: "#2563EB",
                color: "#FFFFFF",
                fontSize: "22px",
                fontWeight: 800,
              }}
            >
              TT
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "28px", fontWeight: 800 }}>
                TokenTrim
              </span>
              <span style={{ fontSize: "15px", color: "#94A3B8" }}>
                LLM Cost Optimizer by Meterline
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ fontSize: "54px", fontWeight: 800, lineHeight: 1.1 }}>
              Cut your LLM bill without cutting quality.
            </div>
            <div style={{ fontSize: "24px", color: "#94A3B8" }}>
              Deterministic savings across 6 providers and 19 models.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "18px",
              color: "#64748B",
            }}
          >
            <span>Free · No Login Required</span>
            <span style={{ color: "#00F0FF" }}>TokenTrim by Meterline</span>
          </div>
        </div>
      ),
      { ...OG_IMAGE_SIZE },
    );
  }

  const { report } = publicReport;
  const uniqueModels = new Set(
    report.lines.flatMap((line) => [
      line.currentModel.id,
      line.recommendedModel.id,
    ]),
  ).size;

  const headline = report.isAlreadyOptimized
    ? "Stack Already Optimized"
    : `Save ${formatUsd(report.monthlySavings)}/mo`;

  const subHeadline = report.isAlreadyOptimized
    ? "No wasted LLM spend found for your quality targets"
    : `${formatUsd(report.annualSavings)}/yr projected savings (-${formatPercent(report.savingsPct)})`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "52px 60px",
          backgroundColor: "#09090B",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(16, 185, 129, 0.24), transparent 50%), radial-gradient(circle at 15% 85%, rgba(37, 99, 235, 0.22), transparent 50%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #2563EB, #10B981)",
                color: "#FFFFFF",
                fontSize: "22px",
                fontWeight: 800,
              }}
            >
              TT
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "30px", fontWeight: 800 }}>
                TokenTrim
              </span>
              <span style={{ fontSize: "15px", color: "#94A3B8" }}>
                LLM Cost Optimizer by Meterline
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 20px",
              borderRadius: "9999px",
              border: "1px solid rgba(0, 240, 255, 0.35)",
              backgroundColor: "rgba(0, 240, 255, 0.1)",
              color: "#00F0FF",
              fontSize: "16px",
              fontWeight: 700,
            }}
          >
            Deterministic Cost Audit
          </div>
        </div>

        {/* Center Hero Savings Figure */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            marginTop: "12px",
          }}
        >
          <div
            style={{
              fontSize: "76px",
              fontWeight: 800,
              letterSpacing: "-0.03em",
              lineHeight: 1.05,
              color: report.isAlreadyOptimized ? "#00F0FF" : "#10B981",
            }}
          >
            {headline}
          </div>
          <div
            style={{
              fontSize: "28px",
              fontWeight: 600,
              color: "#E2E8F0",
            }}
          >
            {subHeadline}
          </div>
        </div>

        {/* Metrics Row (Flexbox only) */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: "20px",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              padding: "22px 24px",
              borderRadius: "16px",
              border: "1px solid #1E293B",
              backgroundColor: "#11131A",
            }}
          >
            <span style={{ fontSize: "15px", color: "#94A3B8" }}>
              CURRENT SPEND
            </span>
            <span
              style={{
                marginTop: "8px",
                fontSize: "34px",
                fontWeight: 800,
                color: "#F8FAFC",
              }}
            >
              {formatUsd(report.currentMonthlySpend)}/mo
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              padding: "22px 24px",
              borderRadius: "16px",
              border: "1px solid rgba(37, 99, 235, 0.45)",
              backgroundColor: "#11131A",
            }}
          >
            <span style={{ fontSize: "15px", color: "#93C5FD" }}>
              OPTIMIZED SPEND
            </span>
            <span
              style={{
                marginTop: "8px",
                fontSize: "34px",
                fontWeight: 800,
                color: "#60A5FA",
              }}
            >
              {formatUsd(report.optimizedMonthlySpend)}/mo
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              padding: "22px 24px",
              borderRadius: "16px",
              border: "1px solid #1E293B",
              backgroundColor: "#11131A",
            }}
          >
            <span style={{ fontSize: "15px", color: "#94A3B8" }}>
              WORKLOADS &amp; MODELS
            </span>
            <span
              style={{
                marginTop: "8px",
                fontSize: "34px",
                fontWeight: 800,
                color: "#00F0FF",
              }}
            >
              {report.lines.length} {report.lines.length === 1 ? "line" : "lines"} ·{" "}
              {uniqueModels} models
            </span>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            fontSize: "16px",
            color: "#64748B",
          }}
        >
          <span>Zero AI math · Strict anti-double-counting · Zero PII</span>
          <span style={{ color: "#94A3B8" }}>Report {publicReport.id}</span>
        </div>
      </div>
    ),
    { ...OG_IMAGE_SIZE },
  );
}
