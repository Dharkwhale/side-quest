"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { getApiClient } from "@/lib/api/client";
import { isApiError } from "@/lib/api/types";
import { googleStartUrlOrNull, login } from "@/lib/auth/api";
import { isSignedIn, useAuthSession } from "@/lib/auth/session";
import { signInSchema, type SignInValues } from "@/components/auth/authForms";
import { APP_NAME } from "@/lib/tokens";
import { adminButton, adminCard, adminField, adminLabel } from "./ui";

const NOT_ADMIN_MESSAGE = "This account isn’t an admin.";
const ADMIN_AFTER_GOOGLE = "/admin";

const ERROR_COPY: Record<string, string> = {
  not_admin: NOT_ADMIN_MESSAGE,
  google: "Google sign-in didn’t finish. Try again, or use email instead.",
};

/**
 * Dedicated admin login (email + password, or Google). Same Auth API as
 * players; only users with role=admin may continue into /admin. Everyone
 * else is bounced to Discover.
 */
export function AdminSignInScreen({ error }: { error?: string | null }) {
  const router = useRouter();
  const session = useAuthSession();
  const checkedSession = useRef(false);
  const [formError, setFormError] = useState<string | null>(
    error && ERROR_COPY[error] ? ERROR_COPY[error] : null,
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  // Must not throw during render — a missing API base was crashing player sign-in.
  const googleHref = googleStartUrlOrNull(ADMIN_AFTER_GOOGLE);

  // Already signed in: admins skip the form; players leave the admin area.
  useEffect(() => {
    if (checkedSession.current || !isSignedIn(session)) return;
    checkedSession.current = true;
    void (async () => {
      try {
        const me = await getApiClient().getMe();
        if (me.user.role === "admin") {
          router.replace("/admin");
          return;
        }
        setFormError(NOT_ADMIN_MESSAGE);
        router.replace("/discover");
      } catch {
        // Stay on the form; they can sign in again.
      }
    })();
  }, [session, router]);

  async function onSubmit(values: SignInValues) {
    setFormError(null);
    try {
      await login(values.email, values.password);
      const me = await getApiClient().getMe();
      if (me.user.role !== "admin") {
        setFormError(NOT_ADMIN_MESSAGE);
        router.replace("/discover");
        return;
      }
      router.replace("/admin");
    } catch (err) {
      setFormError(isApiError(err) ? err.message : "Couldn’t sign in. Try again.");
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <p className="text-sm font-bold tracking-wide text-admin-muted uppercase">
          {APP_NAME}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-admin-text">Admin sign in</h1>
        <p className="mt-2 text-base text-admin-muted">
          Review suggestions, stops, and check-ins.
        </p>
      </div>

      <div className={`${adminCard} p-5`}>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
          <label className={adminLabel}>
            Email
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              className={`${adminField} mt-1`}
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-sm font-semibold text-admin-reject">{errors.email.message}</p>
            )}
          </label>
          <label className={adminLabel}>
            Password
            <input
              type="password"
              autoComplete="current-password"
              className={`${adminField} mt-1`}
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-sm font-semibold text-admin-reject">
                {errors.password.message}
              </p>
            )}
          </label>
          {formError && (
            <p role="alert" className="text-sm font-semibold text-admin-reject">
              {formError}
            </p>
          )}
          <button type="submit" disabled={isSubmitting} className={adminButton.primary}>
            {isSubmitting ? "Signing in…" : "Sign in to admin"}
          </button>
        </form>

        <div
          role="separator"
          aria-label="Or"
          className="my-4 flex items-center gap-3 text-xs font-bold tracking-wide text-admin-muted uppercase"
        >
          <span className="h-px flex-1 bg-admin-border" aria-hidden="true" />
          Or
          <span className="h-px flex-1 bg-admin-border" aria-hidden="true" />
        </div>

        {googleHref ? (
          <a href={googleHref} target="_self" className={`${adminButton.secondary} w-full`}>
            Continue with Google
          </a>
        ) : (
          <button
            type="button"
            className={`${adminButton.secondary} w-full`}
            onClick={() =>
              setFormError(
                "Google sign-in isn’t configured on this deploy (missing NEXT_PUBLIC_API_BASE_URL).",
              )
            }
          >
            Continue with Google
          </button>
        )}
      </div>

      <p className="mt-6 text-center text-sm text-admin-muted">
        Looking for the player app?{" "}
        <Link href="/sign-in" className="font-bold text-admin-primary underline-offset-2 hover:underline">
          Player sign in
        </Link>
      </p>
    </div>
  );
}

export { NOT_ADMIN_MESSAGE };
