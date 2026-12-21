import Link from "next/link";
export default function NotFound() {
  return <main className="mx-auto max-w-md px-4 py-24"><h1 className="text-2xl font-bold">That page isn&apos;t here</h1><p className="mt-2 mb-4 text-soft">The event may be over or taken down.</p><Link className="btn btn-main" href="/">See what&apos;s on</Link></main>;
}
