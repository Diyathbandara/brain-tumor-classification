import { z } from "zod";
import { eq, or, and } from "drizzle-orm";

import { createTRPCRouter, publicProcedure, protectedProcedure, patientProcedure, doctorProcedure, adminProcedure } from "@/server/api/trpc";
import { scans } from "@/server/db/schema";
import { generateScanReport } from "@/server/pdf/generate";
import { sendReportToDoctor } from "@/server/email/send-report";

export const scanRouter = createTRPCRouter({
  create: patientProcedure
    .input(
      z.object({
        imageUrl: z.string(),
        heatmapBase64: z.string(),
        prediction: z.string().min(1),
        confidence: z.number().min(0).max(1),
        allScores: z.record(z.string(), z.number()),
        isTumour: z.boolean(),
        processingTimeMs: z.number().int(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [scan] = await ctx.db
        .insert(scans)
        .values({
          ...input,
          patientId: ctx.user.id,
        })
        .returning();
      return scan!;
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    const query = ctx.db.query.scans.findMany({
      orderBy: (_t, { desc: d }) => [d(_t.createdAt)],
      columns: {
        id: true,
        imageUrl: true,
        prediction: true,
        confidence: true,
        isTumour: true,
        createdAt: true,
        patientId: true,
        doctorEmail: true,
        sharedAt: true,
      },
    });

    // Filter based on user role
    if (ctx.user.role === "patient") {
      // Patients see only their own scans
      return (await query).filter((s) => s.patientId === ctx.user.id);
    } else if (ctx.user.role === "doctor") {
      // Doctors see scans from their assigned patients
      // (scans must have been shared or the doctor must be the patient's assigned doctor)
      return (await query).filter(
        (s) =>
          s.doctorEmail === ctx.user.email ||
          s.patientId === ctx.user.id // If they also happen to be a patient
      );
    }
    // Admins see all scans
    return query;
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const scan = await ctx.db.query.scans.findFirst({
        where: (t, { eq }) => eq(t.id, input.id),
      });

      if (!scan) {
        return null;
      }

      // Permission check
      if (ctx.user.role === "patient" && scan.patientId !== ctx.user.id) {
        throw new Error("Unauthorized: You can only view your own scans");
      } else if (
        ctx.user.role === "doctor" &&
        scan.doctorEmail !== ctx.user.email &&
        scan.patientId !== ctx.user.id
      ) {
        throw new Error("Unauthorized: You can only view scans shared with you");
      }

      return scan;
    }),

  shareWithDoctor: patientProcedure
    .input(
      z.object({
        scanId: z.number().int(),
        doctorEmail: z.string().email(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const scan = await ctx.db.query.scans.findFirst({
        where: (t, { eq }) => eq(t.id, input.scanId),
      });

      if (!scan) {
        throw new Error(`Scan #${input.scanId} not found`);
      }

      // Ensure patient owns the scan
      if (scan.patientId !== ctx.user.id) {
        throw new Error("Unauthorized: You can only share your own scans");
      }

      const reportScan = {
        ...scan,
        createdAt: new Date(scan.createdAt),
      };

      const pdfBuffer = await generateScanReport(reportScan);
      await sendReportToDoctor(reportScan, input.doctorEmail, pdfBuffer);

      const sharedAt = new Date();
      await ctx.db
        .update(scans)
        .set({ doctorEmail: input.doctorEmail, sharedAt })
        .where(eq(scans.id, input.scanId));

      return { sharedAt };
    }),
});
