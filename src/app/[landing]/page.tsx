import type { Metadata } from "next";
import { HubPage } from "@/components/HubPage";
import { LANDING } from "@/lib/landing";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(LANDING).map((landing) => ({ landing }));
export async function generateMetadata({ params }: PageProps<"/[landing]">): Promise<Metadata> {
  const { landing } = await params;
  const p = LANDING[landing];
  return { title: p.title, description: p.intro, alternates: { canonical: `/${landing}/` } };
}
export default async function Landing({ params }: PageProps<"/[landing]">) {
  return <HubPage page={LANDING[(await params).landing]} />;
}
