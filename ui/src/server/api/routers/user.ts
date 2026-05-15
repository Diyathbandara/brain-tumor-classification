import { createTRPCRouter, adminProcedure, patientProcedure, publicProcedure } from "@/server/api/trpc";
import { db } from "@/server/db";
import { user } from "@/server/db/schema";
import { resend } from "@/server/email/client";
import { z } from "zod";
import { eq, and } from "drizzle-orm";

export const userRouter = createTRPCRouter({
  /**
   * Get current user info (public, returns null if not authenticated)
   */
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    return ctx.user;
  }),

  /**
   * Add a new doctor (admin only)
   * Creates doctor user with a temporary password
   */
  addDoctor: adminProcedure
    .input(
      z.object({
        email: z.string().email(),
        name: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      // Check if user already exists
      const existingUser = await db.query.user.findFirst({
        where: eq(user.email, input.email),
      });

      if (existingUser) {
        throw new Error("A user with this email already exists");
      }

      // Create doctor user
      const newUser = await db
        .insert(user)
        .values({
          id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          email: input.email,
          name: input.name,
          role: "doctor",
          emailVerified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      if (!newUser || newUser.length === 0) {
        throw new Error("Failed to create doctor user");
      }

      const doctorUser = newUser[0]!;

      // Send email with login instructions
      try {
        await resend.emails.send({
          from: process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev",
          to: [input.email],
          subject: "Welcome to Brain Tumour AI - Doctor Account Created",
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2>Welcome, ${input.name}!</h2>
              <p>You have been added as a doctor to the Brain Tumour AI system.</p>
              <p>Visit the login page and use:</p>
              <ul>
                <li><strong>Email:</strong> ${input.email}</li>
                <li><strong>Use Magic Link:</strong> Click "Use Magic Link Instead" on the login page and enter your email to receive a login link</li>
              </ul>
              <p>Or set a password during your first login.</p>
              <p><a href="${process.env.NEXT_PUBLIC_AUTH_BASE_URL || "http://localhost:3000"}/login" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Go to Login</a></p>
              <p style="color: #999; font-size: 11px;">If you didn't expect this email, please contact your administrator.</p>
            </div>
          `,
        });
      } catch (error) {
        console.error("Failed to send welcome email:", error);
        // Don't fail if email fails to send
      }

      return {
        success: true,
        userId: doctorUser.id,
        email: doctorUser.email,
      };
    }),

  /**
   * List all doctors (admin only)
   */
  listDoctors: adminProcedure.query(async () => {
    const doctors = await db.query.user.findMany({
      where: eq(user.role, "doctor"),
    });
    return doctors;
  }),

  /**
   * Select/assign a doctor to current patient (patient only)
   */
  selectDoctor: patientProcedure
    .input(
      z.object({
        doctorId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Verify doctor exists
      const doctor = await db.query.user.findFirst({
        where: eq(user.id, input.doctorId),
      });

      if (!doctor || doctor.role !== "doctor") {
        throw new Error("Doctor not found");
      }

      // Update patient's assigned doctor
      await db
        .update(user)
        .set({ assignedDoctorId: input.doctorId, updatedAt: new Date() })
        .where(eq(user.id, ctx.user.id));

      return {
        success: true,
        assignedDoctorId: input.doctorId,
      };
    }),

  /**
   * Get assigned doctor for current patient (patient only)
   */
  getAssignedDoctor: patientProcedure.query(async ({ ctx }) => {
    const patientUser = await db.query.user.findFirst({
      where: eq(user.id, ctx.user.id),
    });

    if (!patientUser || !patientUser.assignedDoctorId) return null;

    const doctor = await db.query.user.findFirst({
      where: eq(user.id, patientUser.assignedDoctorId),
    });

    return doctor ?? null;
  }),
});
