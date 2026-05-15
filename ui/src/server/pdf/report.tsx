import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

Font.register({
  family: "Helvetica",
  fonts: [],
});

const CLASS_LABEL: Record<string, string> = {
  glioma: "Glioma",
  meningioma: "Meningioma",
  pituitary: "Pituitary Adenoma",
  no_tumour: "No Tumour",
};

const CLASS_DESC: Record<string, string> = {
  glioma: "Malignant — glial cell origin",
  meningioma: "Usually benign — meninges origin",
  pituitary: "Usually benign — pituitary adenoma",
  no_tumour: "Healthy brain tissue detected",
};

const ACCENT: Record<string, string> = {
  glioma: "#ef4444",
  meningioma: "#f59e0b",
  pituitary: "#3b82f6",
  no_tumour: "#22c55e",
};

const styles = StyleSheet.create({
  page: {
    backgroundColor: "#0f172a",
    color: "#e2e8f0",
    fontFamily: "Helvetica",
    fontSize: 10,
    padding: 36,
  },
  // Header
  header: {
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
    paddingBottom: 12,
    marginBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: "#f8fafc",
  },
  headerSub: {
    fontSize: 9,
    color: "#64748b",
    marginTop: 2,
  },
  headerMeta: {
    alignItems: "flex-end",
  },
  headerMetaText: {
    fontSize: 9,
    color: "#94a3b8",
  },
  // Result badge section
  resultSection: {
    backgroundColor: "#1e293b",
    borderRadius: 8,
    padding: 14,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  badge: {
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
  },
  confidenceValue: {
    fontSize: 28,
    fontFamily: "Helvetica-Bold",
    color: "#f8fafc",
  },
  confidenceLabel: {
    fontSize: 9,
    color: "#64748b",
    marginTop: 2,
  },
  descText: {
    fontSize: 9,
    color: "#94a3b8",
    marginTop: 4,
  },
  // Images
  imageRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  imageCard: {
    flex: 1,
    backgroundColor: "#1e293b",
    borderRadius: 8,
    padding: 10,
  },
  imageCardTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 6,
  },
  mriImage: {
    width: "100%",
    height: 180,
    objectFit: "contain",
    backgroundColor: "#000",
    borderRadius: 4,
  },
  // Scores
  scoresSection: {
    backgroundColor: "#1e293b",
    borderRadius: 8,
    padding: 14,
    marginBottom: 16,
  },
  scoresSectionTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 10,
  },
  scoreRow: {
    marginBottom: 8,
  },
  scoreHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  scoreLabel: {
    fontSize: 9,
    color: "#94a3b8",
  },
  scoreLabelTop: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#e2e8f0",
  },
  scoreValue: {
    fontSize: 9,
    color: "#64748b",
  },
  scoreValueTop: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#e2e8f0",
  },
  barBg: {
    height: 6,
    backgroundColor: "#334155",
    borderRadius: 3,
  },
  barFill: {
    height: 6,
    borderRadius: 3,
  },
  // Metadata
  metaSection: {
    backgroundColor: "#1e293b",
    borderRadius: 8,
    padding: 14,
    marginBottom: 16,
  },
  metaSectionTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  metaKey: {
    fontSize: 9,
    color: "#64748b",
  },
  metaValue: {
    fontSize: 9,
    color: "#cbd5e1",
    fontFamily: "Helvetica-Bold",
  },
  // Disclaimer
  disclaimer: {
    borderWidth: 1,
    borderColor: "#78350f",
    backgroundColor: "#1c1208",
    borderRadius: 6,
    padding: 10,
  },
  disclaimerText: {
    fontSize: 8,
    color: "#d97706",
    lineHeight: 1.5,
  },
  // Footer
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    borderTopWidth: 1,
    borderTopColor: "#1e293b",
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: {
    fontSize: 7,
    color: "#475569",
  },
});

export type ReportScan = {
  id: number;
  imageUrl: string;
  heatmapBase64: string | null;
  prediction: string;
  confidence: number;
  allScores: Record<string, number>;
  isTumour: boolean;
  processingTimeMs: number;
  createdAt: Date;
};

const SCORE_ORDER = ["glioma", "meningioma", "pituitary", "no_tumour"];

export function ReportDocument({ scan }: { scan: ReportScan }) {
  const accent = ACCENT[scan.prediction] ?? "#64748b";
  const label = CLASS_LABEL[scan.prediction] ?? scan.prediction;
  const desc = CLASS_DESC[scan.prediction] ?? "";
  const pct = Math.round(scan.confidence * 100);
  const date = new Date(scan.createdAt);

  const sortedScores = SCORE_ORDER.map((k) => ({
    key: k,
    label: CLASS_LABEL[k] ?? k,
    value: scan.allScores[k] ?? 0,
    isTop: k === scan.prediction,
    color: ACCENT[k] ?? "#64748b",
  }));

  return (
    <Document
      title={`Brain MRI Report — Scan #${scan.id}`}
      author="Cancer Detection AI"
      subject="MRI Brain Tumour Analysis"
    >
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>🧠 MRI Brain Tumour Report</Text>
            <Text style={styles.headerSub}>
              AI-Assisted Analysis · Cancer Detection AI
            </Text>
          </View>
          <View style={styles.headerMeta}>
            <Text style={styles.headerMetaText}>
              Scan ID: #{scan.id}
            </Text>
            <Text style={styles.headerMetaText}>
              {date.toLocaleDateString("en-US", {
                weekday: "short",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </Text>
            <Text style={styles.headerMetaText}>
              {date.toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          </View>
        </View>

        {/* Result badge */}
        <View style={styles.resultSection}>
          <View
            style={[
              styles.badge,
              { borderColor: accent, backgroundColor: `${accent}20` },
            ]}
          >
            <Text style={[styles.badgeText, { color: accent }]}>
              {scan.isTumour ? "⚠ " : "✓ "}
              {label}
            </Text>
          </View>
          <View>
            <Text style={styles.confidenceValue}>{pct}%</Text>
            <Text style={styles.confidenceLabel}>confidence</Text>
          </View>
          <View>
            <Text style={[styles.badgeText, { color: "#94a3b8", fontSize: 10 }]}>
              {scan.isTumour ? "Tumour detected" : "No tumour detected"}
            </Text>
            <Text style={styles.descText}>{desc}</Text>
          </View>
        </View>

        {/* Images */}
        <View style={styles.imageRow}>
          <View style={styles.imageCard}>
            <Text style={styles.imageCardTitle}>Original MRI</Text>
            {scan.imageUrl ? (
              <Image style={styles.mriImage} src={scan.imageUrl} />
            ) : (
              <View
                style={[
                  styles.mriImage,
                  {
                    alignItems: "center",
                    justifyContent: "center",
                  },
                ]}
              >
                <Text style={{ color: "#475569", fontSize: 9 }}>
                  Image not available
                </Text>
              </View>
            )}
          </View>
          <View style={styles.imageCard}>
            <Text style={styles.imageCardTitle}>Grad-CAM Heatmap</Text>
            {scan.heatmapBase64 ? (
              <Image
                style={styles.mriImage}
                src={`data:image/png;base64,${scan.heatmapBase64}`}
              />
            ) : (
              <View
                style={[
                  styles.mriImage,
                  { alignItems: "center", justifyContent: "center" },
                ]}
              >
                <Text style={{ color: "#475569", fontSize: 9 }}>
                  Heatmap not available
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Score breakdown */}
        <View style={styles.scoresSection}>
          <Text style={styles.scoresSectionTitle}>Classification Scores</Text>
          {sortedScores.map(({ key, label: l, value, isTop, color }) => (
            <View key={key} style={styles.scoreRow}>
              <View style={styles.scoreHeader}>
                <Text style={isTop ? styles.scoreLabelTop : styles.scoreLabel}>
                  {l}
                </Text>
                <Text style={isTop ? styles.scoreValueTop : styles.scoreValue}>
                  {(value * 100).toFixed(1)}%
                </Text>
              </View>
              <View style={styles.barBg}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${value * 100}%`,
                      backgroundColor: isTop ? "#6366f1" : color,
                      opacity: isTop ? 1 : 0.55,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>

        {/* Metadata */}
        <View style={styles.metaSection}>
          <Text style={styles.metaSectionTitle}>Scan Details</Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaKey}>Scan ID</Text>
            <Text style={styles.metaValue}>#{scan.id}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaKey}>Date</Text>
            <Text style={styles.metaValue}>
              {date.toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaKey}>Processing time</Text>
            <Text style={styles.metaValue}>{scan.processingTimeMs} ms</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaKey}>Status</Text>
            <Text
              style={[
                styles.metaValue,
                { color: scan.isTumour ? "#f87171" : "#4ade80" },
              ]}
            >
              {scan.isTumour ? "Tumour detected" : "No tumour"}
            </Text>
          </View>
        </View>

        {/* Disclaimer */}
        <View style={styles.disclaimer}>
          <Text style={styles.disclaimerText}>
            ⚠ IMPORTANT DISCLAIMER: This report is generated by an AI system
            and is intended for educational and research purposes only. It does
            NOT constitute a medical diagnosis or clinical opinion. This analysis
            must not be used as the sole basis for any medical decisions. Always
            consult a qualified radiologist or physician for clinical evaluation
            and diagnosis.
          </Text>
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            Cancer Detection AI · Scan #{scan.id}
          </Text>
          <Text style={styles.footerText}>
            Generated{" "}
            {new Date().toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
