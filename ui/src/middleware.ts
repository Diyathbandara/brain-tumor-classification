import { type NextRequest, NextResponse } from "next/server";

type AuthSessionResponse = {
  user?: { role?: string };
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public routes that don't need auth
  const publicRoutes = [
    "/login",
    "/register",
    "/api",
    "/_next",
    "/public",
    "/.well-known",
  ];

  const isPublicRoute = publicRoutes.some((route) => pathname.startsWith(route));

  if (isPublicRoute) {
    return NextResponse.next();
  }

  // Middleware runs on Edge, so resolve session through the Node auth route.
  let session: AuthSessionResponse | null = null;
  try {
    const response = await fetch(
      `${request.nextUrl.origin}/api/auth/get-session`,
      {
        method: "GET",
        headers: {
          cookie: request.headers.get("cookie") ?? "",
        },
        cache: "no-store",
      },
    );

    if (response.ok) {
      const data = (await response.json()) as AuthSessionResponse | null;
      session = data;
    } else {
      console.error(
        "Failed to get session in middleware",
        await response.text(),
      );
    }
  } catch (err) {
    console.error("Failed to get session in middleware", err);
  }

  if (!session?.user) {
    // Redirect to login if not authenticated
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Role-based redirects and route protection
  const user = session.user;

  // If accessing admin dashboard, user must be admin
  if (pathname.startsWith("/admin") && user.role !== "admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // If accessing doctor dashboard, user must be doctor
  if (pathname.startsWith("/doctor") && user.role !== "doctor") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // If on login/register while authenticated, redirect based on role
  if (pathname === "/login" || pathname === "/register") {
    if (user.role === "admin") {
      return NextResponse.redirect(new URL("/admin", request.url));
    } else if (user.role === "doctor") {
      return NextResponse.redirect(new URL("/doctor", request.url));
    } else {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
