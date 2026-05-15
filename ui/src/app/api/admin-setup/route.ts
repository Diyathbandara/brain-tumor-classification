import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import { user } from "@/server/db/schema";
import { env } from "@/env";
import { eq } from "drizzle-orm";

export async function POST(req: Request) {
  try {
    // Validate admin setup secret
    const { secret, email, password, name } = await req.json();

    if (secret !== env.ADMIN_SETUP_SECRET) {
      return new Response(JSON.stringify({ error: "Invalid setup secret" }), {
        status: 401,
      });
    }

    // Check if any admin user already exists
    const existingAdmin = await db.query.user.findFirst({
      where: eq(user.role, "admin"),
    });

    if (existingAdmin) {
      return new Response(
        JSON.stringify({ error: "Admin user already exists" }),
        { status: 400 }
      );
    }

    // Create first admin user via Better Auth
    const result = await auth.api.signUpEmail({
      body: {
        email,
        password,
        name: name ?? "Admin",
      },
    });

    if (!result.user) {
      throw new Error("Failed to create admin user");
    }

    // Update role to admin
    await db
      .update(user)
      .set({ role: "admin" })
      .where(eq(user.id, result.user.id));

    return new Response(
      JSON.stringify({
        success: true,
        message: "Admin user created successfully",
        userId: result.user.id,
      }),
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin setup error:", error);
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error ? error.message : "Failed to create admin user",
      }),
      { status: 500 }
    );
  }
}
