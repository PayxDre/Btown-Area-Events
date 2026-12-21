"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
export function AdminLogin({ configured }: { configured: boolean }) {
  const [err, setErr] = useState(""); const router = useRouter();
  return (
    <main className="mx-auto max-w-sm px-4 py-20"><h1 className="mb-4 text-2xl font-bold">Admin sign-in</h1>
      {configured ? <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const password = new FormData(e.currentTarget).get("password"); const r = await fetch("/api/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) }).then((x) => x.json()).catch(() => ({ error: "Couldn't reach the server" })); if (r.ok) router.refresh(); else setErr(r.error); }}>
        <input type="password" name="password" required autoComplete="current-password" aria-label="Password" placeholder="Password" className="field" /><button className="btn btn-main w-full">Sign in</button>{err && <p role="alert" className="text-red">{err}</p>}</form>
        : <p>Set <code>ADMIN_PASSWORD</code> and <code>SESSION_SECRET</code> (16+ characters) in the server&apos;s environment to turn this page on.</p>}
    </main>
  );
}
