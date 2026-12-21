import { AdminApp, type AdminEvent } from "@/components/Admin";
import { AdminLogin } from "@/components/AdminLogin";
import { adminConfigured, isAdmin } from "@/lib/auth";
import { listForAdmin, toView } from "@/lib/repo";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };
export default async function Admin() {
  if (!(await isAdmin())) return <AdminLogin configured={adminConfigured()} />;
  const rows = (await listForAdmin()).map((r): AdminEvent => ({ ...toView(r), publishState: r.publishState, needsReview: r.needsReview, origin: r.origin, submitterName: r.submitterName, submitterEmail: r.submitterEmail, lockedFields: r.lockedFields }));
  return <AdminApp events={rows} />;
}
