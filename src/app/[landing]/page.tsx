import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HubPage } from "@/components/HubPage";
import { LANDING } from "@/lib/landing";

const find = (s: string) => (Object.hasOwn(LANDING, s) ? LANDING[s] : undefined);
export async function generateMetadata({ params }: PageProps<"/[landing]">): Promise<Metadata> {
  const { landing } = await params;
  const p = find(landing);
  return p ? { title: p.title, description: p.intro, alternates: { canonical: `/${landing}` } } : {};
}
export default async function Landing({ params, searchParams }: PageProps<"/[landing]">) {
  const page = find((await params).landing);
  if (!page) notFound();
  return <HubPage params={await searchParams} page={page} />;
}
