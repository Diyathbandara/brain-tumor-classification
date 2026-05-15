import { resend } from "./client";
import { type ReportScan } from "../pdf/report";

const CLASS_LABEL: Record<string, string> = {
  glioma: "Glioma",
  meningioma: "Meningioma",
  pituitary: "Pituitary Adenoma",
  no_tumour: "No Tumour",
};

export async function sendReportToDoctor(
  scan: ReportScan,
  doctorEmail: string,
  pdfBuffer: Buffer,
): Promise<void> {
  const label = CLASS_LABEL[scan.prediction] ?? scan.prediction;
  const pct = Math.round(scan.confidence * 100);
  const dateStr = new Date(scan.createdAt).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const statusText = scan.isTumour ? "Tumour Detected" : "No Tumour Detected";
  const statusColour = scan.isTumour ? "#ef4444" : "#22c55e";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Brain MRI Analysis Report</title>
</head>
<body style="margin:0;padding:0;background:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#1e293b;border-radius:12px;overflow:hidden;border:1px solid #334155;">

          <!-- Header -->
          <tr>
            <td style="background:#0f172a;padding:24px 32px;border-bottom:1px solid #334155;">
              <p style="margin:0;font-size:20px;font-weight:700;color:#f8fafc;">🧠 Brain MRI Analysis Report</p>
              <p style="margin:4px 0 0;font-size:13px;color:#64748b;">Cancer Detection AI · AI-Assisted Analysis</p>
            </td>
          </tr>

          <!-- Result highlight -->
          <tr>
            <td style="padding:24px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;border-radius:8px;padding:20px;border:1px solid #334155;">
                <tr>
                  <td>
                    <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1px;">Classification Result</p>
                    <p style="margin:0;font-size:22px;font-weight:800;color:#f8fafc;">${label}</p>
                    <p style="margin:4px 0 0;font-size:14px;font-weight:700;color:${statusColour};">${statusText}</p>
                  </td>
                  <td align="right">
                    <p style="margin:0;font-size:40px;font-weight:800;color:#f8fafc;">${pct}%</p>
                    <p style="margin:0;font-size:11px;color:#64748b;">confidence</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Details -->
          <tr>
            <td style="padding:0 32px 24px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;border-radius:8px;border:1px solid #334155;">
                <tr>
                  <td style="padding:14px 20px;border-bottom:1px solid #1e293b;">
                    <span style="font-size:12px;color:#64748b;">Scan Date</span>
                    <span style="float:right;font-size:12px;color:#cbd5e1;">${dateStr}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 20px;border-bottom:1px solid #1e293b;">
                    <span style="font-size:12px;color:#64748b;">Scan ID</span>
                    <span style="float:right;font-size:12px;color:#cbd5e1;font-family:monospace;">#${scan.id}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 20px;">
                    <span style="font-size:12px;color:#64748b;">Processing Time</span>
                    <span style="float:right;font-size:12px;color:#cbd5e1;">${scan.processingTimeMs} ms</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- PDF note -->
          <tr>
            <td style="padding:0 32px 24px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#172033;border-radius:8px;padding:16px 20px;border:1px solid #1e3a5f;">
                <tr>
                  <td>
                    <p style="margin:0;font-size:13px;color:#93c5fd;">📎 Full report attached</p>
                    <p style="margin:6px 0 0;font-size:12px;color:#64748b;">The complete analysis including the original MRI scan, Grad-CAM heatmap, and all classification scores is attached as a PDF.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Disclaimer -->
          <tr>
            <td style="padding:0 32px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#1c1208;border-radius:8px;padding:14px 18px;border:1px solid #78350f;">
                <tr>
                  <td>
                    <p style="margin:0;font-size:11px;color:#d97706;line-height:1.6;">⚠️ This report is AI-generated and intended for educational and research purposes only. It does not constitute a medical diagnosis. Please consult qualified clinical specialists for evaluation and treatment decisions.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#0f172a;padding:16px 32px;border-top:1px solid #334155;">
              <p style="margin:0;font-size:11px;color:#475569;">Sent by Cancer Detection AI · This is an automated message.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const fromAddress = process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";

  const { error } = await resend.emails.send({
    from: `Cancer Detection AI <${fromAddress}>`,
    to: [doctorEmail],
    subject: `Brain MRI Report — ${label} (${pct}% confidence) · Scan #${scan.id}`,
    html,
    attachments: [
      {
        filename: `mri-report-scan-${scan.id}.pdf`,
        content: pdfBuffer,
      },
    ],
  });

  if (error) {
    throw new Error(`Failed to send email: ${error.message}`);
  }
}
