"use client";

export default function AdminError({ retry }: { retry: () => void }) {
  return <section className="panel mx-auto my-10 max-w-lg space-y-4">
    <h1 className="heading">Unable to load this admin view</h1>
    <p role="alert">Check your connection and try again.</p>
    <button className="cta" onClick={() => retry()}>Retry</button>
  </section>;
}
