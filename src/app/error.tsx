"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-md px-4 py-24"><h1 className="text-2xl font-bold">The listings didn&apos;t load</h1><p className="mt-2 mb-4 text-soft">Something went wrong on our side. Try again in a minute.</p><button className="btn btn-main" onClick={reset}>Try again</button></main>;
}
