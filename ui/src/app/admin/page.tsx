"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/trpc/react";
import { authClient } from "@/lib/auth-client";

export default function AdminDashboard() {
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // tRPC queries
  const listDoctors = api.user.listDoctors.useQuery();
  const addDoctorMutation = api.user.addDoctor.useMutation();

  // Form state
  const [newDoctorEmail, setNewDoctorEmail] = useState("");
  const [newDoctorName, setNewDoctorName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const sess = await authClient.getSession();
        if (!sess?.data || sess.data.user.role !== "admin") {
          router.push("/login");
        } else {
          setSession(sess.data.user);
        }
      } catch (err) {
        console.error("Failed to get session in AdminDashboard", err);
        router.push("/login");
      }
      setLoading(false);
    };
    checkSession();
  }, [router]);

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    try {
      await addDoctorMutation.mutateAsync({
        email: newDoctorEmail,
        name: newDoctorName,
      });

      setSuccess(
        `Doctor added successfully! Magic link sent to ${newDoctorEmail}`
      );
      setNewDoctorEmail("");
      setNewDoctorName("");
      await listDoctors.refetch();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add doctor"
      );
    }
  };

  const handleLogout = async () => {
    await authClient.signOut();
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <p className="text-white">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Admin Dashboard</h1>
            <p className="text-slate-400">Welcome, {session?.name}</p>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium transition"
          >
            Logout
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Add Doctor */}
          <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
            <h2 className="text-2xl font-bold text-white mb-4">Add Doctor</h2>

            {error && (
              <div className="mb-4 p-3 bg-red-900/20 border border-red-700 text-red-300 rounded-lg text-sm">
                {error}
              </div>
            )}

            {success && (
              <div className="mb-4 p-3 bg-green-900/20 border border-green-700 text-green-300 rounded-lg text-sm">
                {success}
              </div>
            )}

            <form onSubmit={handleAddDoctor} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-white mb-2">
                  Doctor Name
                </label>
                <input
                  id="name"
                  type="text"
                  value={newDoctorName}
                  onChange={(e) => setNewDoctorName(e.target.value)}
                  placeholder="Dr. Jane Smith"
                  className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-white mb-2">
                  Doctor Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={newDoctorEmail}
                  onChange={(e) => setNewDoctorEmail(e.target.value)}
                  placeholder="doctor@hospital.com"
                  className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={addDoctorMutation.isPending}
                className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {addDoctorMutation.isPending ? "Adding..." : "Add Doctor"}
              </button>
            </form>
          </div>

          {/* Doctor List */}
          <div className="bg-slate-900 rounded-lg border border-slate-700 p-6">
            <h2 className="text-2xl font-bold text-white mb-4">Doctors</h2>

            {listDoctors.isLoading ? (
              <p className="text-slate-400">Loading doctors...</p>
            ) : listDoctors.data && listDoctors.data.length === 0 ? (
              <p className="text-slate-400">No doctors added yet</p>
            ) : (
              <div className="space-y-3">
                {listDoctors.data?.map((doctor) => (
                  <div
                    key={doctor.id}
                    className="p-4 bg-slate-800 rounded-lg border border-slate-700"
                  >
                    <p className="text-white font-medium">{doctor.name}</p>
                    <p className="text-slate-400 text-sm">{doctor.email}</p>
                    <p className="text-slate-500 text-xs mt-1">
                      Added: {new Date(doctor.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
