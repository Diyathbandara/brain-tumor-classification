"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function AuthNav() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const sess = await authClient.getSession();
        setSession(sess?.data?.user || null);
      } catch (err) {
        console.error("Failed to get session in AuthNav", err);
        setSession(null);
      }
      setLoading(false);
    };
    checkSession();
  }, []);

  const handleLogout = async () => {
    await authClient.signOut();
    router.push("/login");
  };

  if (loading) {
    return null;
  }

  if (!session) {
    return (
      <nav className="flex items-center gap-1">
        <Link
          href="/login"
          className="rounded-md px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
        >
          Login
        </Link>
        <Link
          href="/register"
          className="rounded-md px-3 py-1.5 text-sm bg-blue-600 text-white transition-colors hover:bg-blue-700"
        >
          Register
        </Link>
      </nav>
    );
  }

  return (
    <nav className="flex items-center gap-3">
      {session.role === "patient" && (
        <>
          <Link
            href="/"
            className="rounded-md px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            New Scan
          </Link>
          <Link
            href="/history"
            className="rounded-md px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
          >
            History
          </Link>
        </>
      )}
      {session.role === "doctor" && (
        <Link
          href="/doctor"
          className="rounded-md px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
        >
          Dashboard
        </Link>
      )}
      {session.role === "admin" && (
        <Link
          href="/admin"
          className="rounded-md px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
        >
          Admin
        </Link>
      )}

      <div className="flex items-center gap-2 pl-2 border-l border-slate-700">
        <div className="text-right">
          <p className="text-sm font-medium text-slate-100">{session.name}</p>
          <p className="text-xs text-slate-400 capitalize">{session.role}</p>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-md px-3 py-1.5 text-sm text-red-400 transition-colors hover:bg-red-900/20"
        >
          Logout
        </button>
      </div>
    </nav>
  );
}
