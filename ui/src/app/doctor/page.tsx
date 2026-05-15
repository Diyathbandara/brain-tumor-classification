import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import { user, scans } from "@/server/db/schema";
import { eq, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

export default async function DoctorDashboard() {
  const session = await auth.api.getSession();

  if (!session || session.user.role !== "doctor") {
    redirect("/login");
  }

  const doctorEmail = session.user.email;

  // Get all scans shared with this doctor
  const sharedScans = await db.query.scans.findMany({
    where: eq(scans.doctorEmail, doctorEmail),
  });

  // Get all patients assigned to this doctor
  const assignedPatients = await db.query.user.findMany({
    where: and(
      eq(user.role, "patient"),
      eq(user.assignedDoctorId, session.user.id)
    ),
  });

  return (
    <div className="min-h-screen bg-black">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Doctor Dashboard</h1>
          <p className="text-slate-400">
            Welcome, {session.user.name}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Assigned Patients */}
          <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
            <h2 className="text-2xl font-bold text-white mb-4">Assigned Patients</h2>
            {assignedPatients.length === 0 ? (
              <p className="text-slate-400">No patients assigned yet</p>
            ) : (
              <div className="space-y-3">
                {assignedPatients.map((patient) => (
                  <div
                    key={patient.id}
                    className="p-4 bg-slate-800 rounded-lg border border-slate-700 hover:border-blue-500 transition"
                  >
                    <p className="text-white font-medium">{patient.name}</p>
                    <p className="text-slate-400 text-sm">{patient.email}</p>
                    <p className="text-slate-500 text-xs mt-1">
                      Registered: {new Date(patient.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Shared Scans */}
          <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
            <h2 className="text-2xl font-bold text-white mb-4">Shared Scans</h2>
            {sharedScans.length === 0 ? (
              <p className="text-slate-400">No scans shared with you yet</p>
            ) : (
              <div className="space-y-3">
                {sharedScans.map((scan) => (
                  <Link
                    key={scan.id}
                    href={`/scan/${scan.id}`}
                    className="p-4 bg-slate-800 rounded-lg border border-slate-700 hover:border-blue-500 transition block"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-white font-medium">Scan #{scan.id}</p>
                        <p className="text-slate-400 text-sm">
                          {scan.prediction}
                        </p>
                        <p className="text-slate-500 text-xs mt-1">
                          {new Date(scan.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <div
                          className={`px-3 py-1 rounded-full text-xs font-medium ${
                            scan.isTumour
                              ? "bg-red-900/30 text-red-300"
                              : "bg-green-900/30 text-green-300"
                          }`}
                        >
                          {scan.isTumour ? "Tumour Detected" : "No Tumour"}
                        </div>
                        <p className="text-slate-400 text-xs mt-2">
                          {(scan.confidence * 100).toFixed(1)}% confidence
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
