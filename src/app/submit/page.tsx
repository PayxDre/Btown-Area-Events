import { SiteFooter, SiteHeader } from "@/components/Shell";
import { SubmitForm } from "@/components/SubmitForm";
export const metadata = { title: "Add an event", description: "Tell us about an event in Boyertown, Gilbertsville or Pottstown." };
export default function Submit() {
  return <><SiteHeader /><main className="mx-auto max-w-2xl px-4 py-8"><h1 className="text-3xl font-extrabold">Add an event</h1><p className="mt-2 mb-6 text-soft">For fire companies, PTAs, churches, farms, shops and neighbors. It must be in Boyertown, Gilbertsville or Pottstown. A person checks every submission before it goes up.</p><SubmitForm /></main><SiteFooter /></>;
}
