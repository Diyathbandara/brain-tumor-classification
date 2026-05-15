"use client";

import { useState } from "react";

import { api } from "@/trpc/react";

interface DoctorShareFormProps {
  scanId: number;
  sharedAt?: Date | null;
  doctorEmail?: string | null;
}

export function DoctorShareForm({
  scanId,
  sharedAt,
  doctorEmail: initialEmail,
}: DoctorShareFormProps) {
  const [email, setEmail] = useState(initialEmail ?? "");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [successAt, setSuccessAt] = useState<Date | null>(
    sharedAt ? new Date(sharedAt) : null,
  );

  const share = api.scan.shareWithDoctor.useMutation({
    onSuccess: (data) => {
      setSuccessAt(new Date(data.sharedAt));
    },
  });

  const validate = (value: string) => {
    if (!value) return "Email address is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      return "Please enter a valid email address.";
    return null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate(email);
    if (err) {
      setEmailError(err);
      return;
    }
    setEmailError(null);
    share.mutate({ scanId, doctorEmail: email });
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="mb-4 flex items-center gap-2">
        <span className="text-base">📤</span>
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Share with Doctor
        </p>
      </div>

      {successAt ? (
        <div className="space-y-3">
          {/* Success state */}
          <div className="flex items-start gap-3 rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3">
            <span className="mt-0.5 text-green-400">✓</span>
            <div>
              <p className="text-sm font-medium text-green-400">
                Report sent successfully
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Sent to{" "}
                <span className="font-medium text-slate-300">{email || initialEmail}</span>
                {" · "}
                {successAt.toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>
          {/* Allow re-sending */}
          <button
            onClick={() => {
              setSuccessAt(null);
              share.reset();
            }}
            className="text-xs text-slate-500 underline-offset-2 hover:text-slate-300 hover:underline"
          >
            Send to a different doctor
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <p className="text-sm text-slate-400">
            The full report PDF (original MRI, Grad-CAM heatmap, and
            classification scores) will be emailed directly to the doctor.
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor={`doctor-email-${scanId}`}
              className="text-xs font-medium text-slate-400"
            >
              Doctor&apos;s email address
            </label>
            <input
              id={`doctor-email-${scanId}`}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="doctor@hospital.com"
              disabled={share.isPending}
              className={`w-full rounded-lg border bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none transition-colors focus:ring-1 disabled:cursor-not-allowed disabled:opacity-50 ${
                emailError
                  ? "border-red-500/60 focus:border-red-500 focus:ring-red-500/30"
                  : "border-slate-700 focus:border-blue-500 focus:ring-blue-500/30"
              }`}
            />
            {emailError && (
              <p className="text-xs text-red-400">{emailError}</p>
            )}
          </div>

          {share.error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {share.error.message}
            </div>
          )}

          <button
            type="submit"
            disabled={share.isPending || !email}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {share.isPending ? (
              <>
                <svg
                  className="h-4 w-4 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Generating &amp; sending report…
              </>
            ) : (
              <>📧 Send Report to Doctor</>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
