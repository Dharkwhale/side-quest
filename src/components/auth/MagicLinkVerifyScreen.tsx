"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { FIELD_ERROR } from "@/components/candy/field";
import { verifyMagicLink } from "@/lib/auth/api";
import { safeReturnTo } from "@/lib/auth/returnTo";
import { isApiError } from "@/lib/api/types";
import { AuthBrand, AuthCard } from "./AuthChrome";

/**
 * Email deep link: /magic-link?token=…&redirect=…
 * Do not call the API on load — WhatsApp (and similar) preview bots would
 * consume the one-time link. Only the Sign in button verifies.
 */
export function MagicLinkVerifyScreen({
  token,
  redirect,
}: {
  token?: string | null;
  redirect?: string | null;
}) {
  const router = useRouter();
  const returnTo = safeReturnTo(redirect);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(!token?.trim());
  const [formError, setFormError] = useState<string | null>(null);

  const magicRequestHref =
    returnTo === "/discover"
      ? "/sign-in/magic"
      : `/sign-in/magic?next=${encodeURIComponent(returnTo)}`;

  async function onSignIn() {
    if (!token?.trim()) {
      setExpired(true);
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      await verifyMagicLink(token.trim());
      router.replace(returnTo);
    } catch (error) {
      if (isApiError(error) && error.message.startsWith("Can’t reach")) {
        setFormError(error.message);
      } else {
        setExpired(true);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 pt-2 pb-10">
      <AuthBrand subtitle="Magic link" />
      <AuthCard>
        {expired ? (
          <>
            <p role="alert" className="mb-4 text-candy-lg font-medium">
              This link has expired or was already used
            </p>
            <CandyLink href={magicRequestHref} size="big">
              Send a new magic link
            </CandyLink>
            <p className="mt-3 text-center text-candy-sm font-semibold text-muted">
              Or{" "}
              <Link href="/sign-in" className="font-extrabold text-purple underline">
                sign in another way
              </Link>
            </p>
          </>
        ) : (
          <>
            <p className="mb-4 text-candy-lg font-medium">
              Tap below to finish signing in. We wait for your tap so preview
              bots don’t use up this link.
            </p>
            {formError && (
              <p role="alert" className={`${FIELD_ERROR} mb-3`}>
                {formError}
              </p>
            )}
            <CandyButton type="button" size="big" disabled={busy} onClick={() => void onSignIn()}>
              {busy ? "Signing in…" : "Sign in"}
            </CandyButton>
          </>
        )}
      </AuthCard>
    </div>
  );
}
