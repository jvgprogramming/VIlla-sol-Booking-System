"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function AuthSync({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  useEffect(() => {
    // Legacy fragments cannot be verified against this browser's sign-in request.
    const fragment = new URLSearchParams(location.hash.slice(1));
    if (fragment.has("access_token") || fragment.has("error_code") || fragment.has("error")) {
      location.replace(signedIn ? "/booking" : "/login?link=expired");
      return;
    }
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("villa-sol-account");
    // Send no credentials. Only the server confirms the session after the refresh.
    if (signedIn) channel.postMessage("signed-in");
    else channel.onmessage = event => {
      if (event.data === "signed-in") router.refresh();
    };
    return () => channel.close();
  }, [router, signedIn]);
  return null;
}
