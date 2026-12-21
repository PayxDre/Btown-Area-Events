import { HubPage } from "@/components/HubPage";
export const metadata = { alternates: { canonical: "/" } };
export default async function Home({ searchParams }: PageProps<"/">) {
  return <HubPage params={await searchParams} />;
}
