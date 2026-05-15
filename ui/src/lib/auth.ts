import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, magicLink } from "better-auth/plugins";

import { db } from "@/server/db";
import { account, session, user, verification } from "@/server/db/schema";
import { env } from "@/env";
import { resend } from "@/server/email/client";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user,
      session,
      account,
      verification,
    },
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  appName: "Brain Tumour AI",

  emailAndPassword: {
    enabled: true,
  },

  plugins: [
    admin({
      defaultRole: "patient",
      adminRoles: ["admin"],
    }),
    magicLink({
      sendMagicLink: async ({ email, url }, _ctx) => {
        await resend.emails.send({
          from: process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev",
          to: [email],
          subject: "Your Brain Tumour AI Magic Link",
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <p>Click the link below to sign in to Brain Tumour AI:</p>
              <p><a href="${url}" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Sign In</a></p>
              <p style="color: #666; font-size: 12px;">This link expires in 15 minutes.</p>
              <p style="color: #999; font-size: 11px;">If you didn't request this link, you can safely ignore this email.</p>
            </div>
          `,
        });
      },
      expiresIn: 15 * 60, // 15 minutes
    }),
  ],
});
