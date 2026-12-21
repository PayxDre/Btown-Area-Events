import { SiteFooter, SiteHeader } from "@/components/Shell";
import { DigestAction } from "@/components/DigestAction";
export const metadata = { title: "Weekend email", robots: { index: false }, referrer: "no-referrer" };
export default async function Digest({ searchParams }: PageProps<"/digest">) {
  const p = await searchParams; const s = (v: unknown) => (typeof v === "string" ? v : "");
  return <><SiteHeader /><main className="mx-auto max-w-lg px-4 py-12">{s(p.confirm) ? <DigestAction token={s(p.confirm)} kind="confirm" /> : s(p.unsubscribe) ? <DigestAction token={s(p.unsubscribe)} kind="unsubscribe" /> : <p>Open the link from your email to manage your subscription.</p>}</main><SiteFooter /></>;
}
