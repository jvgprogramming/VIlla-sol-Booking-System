let pending: Promise<Response> | undefined;

async function initialize() {
  const start = () => fetch("/api/demo/start", { method: "POST" });
  return navigator.locks ? await navigator.locks.request("villa-sol-start", start) : start();
}

export function startDemo() {
  pending ??= initialize().finally(() => { pending = undefined; });
  return pending;
}
