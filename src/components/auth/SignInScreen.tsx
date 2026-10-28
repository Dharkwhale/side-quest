"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CandyAnchor, CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { googleStartUrlOrNull, login } from "@/lib/auth/api";
import { safeReturnTo } from "@/lib/auth/returnTo";
import { isApiError } from "@/lib/api/types";
import { AuthBrand, AuthCard, OrDivider } from "./AuthChrome";
import { signInSchema, type SignInValues } from "./authForms";

const AUTH_ERRORS: Record<string, string> = {
  link_expired: "That magic link has expired or was already used. Request a new one.",
  google: "Google sign-in didn’t finish. Try again, or use email instead.",
};

export function SignInScreen({
  next,
  error,
}: {
  next?: string | null;
  error?: string | null;
}) {
  const router = useRouter();
  const returnTo = safeReturnTo(next);
  const [formError, setFormError] = useState<string | null>(
    error && AUTH_ERRORS[error] ? AUTH_ERRORS[error] : null,
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: SignInValues) {
    setFormError(null);
    try {
      await login(values.email, values.password);
      router.replace(returnTo);
    } catch (error) {
      setFormError(isApiError(error) ? error.message : "Couldn’t sign in. Try again.");
    }
  }

  const signUpHref =
    returnTo === "/discover" ? "/sign-up" : `/sign-up?next=${encodeURIComponent(returnTo)}`;
  const magicHref =
    returnTo === "/discover"
      ? "/sign-in/magic"
      : `/sign-in/magic?next=${encodeURIComponent(returnTo)}`;
  const forgotHref = "/sign-in/forgot";
  // Must not throw during render — a missing API base was crashing /sign-in.
  const googleHref = googleStartUrlOrNull(returnTo);

  return (
    <div className="px-4 pt-2 pb-10">
      <AuthBrand subtitle="Welcome back" />
      <AuthCard>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <label className={FIELD_LABEL}>
            Email
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              className={FIELD_INPUT}
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            {errors.email && <p className={FIELD_ERROR}>{errors.email.message}</p>}
          </label>
          <label className={FIELD_LABEL}>
            Password
            <input
              type="password"
              autoComplete="current-password"
              className={FIELD_INPUT}
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            {errors.password && <p className={FIELD_ERROR}>{errors.password.message}</p>}
          </label>
          <div className="mb-3 flex justify-end">
            <Link href={forgotHref} className="min-h-11 text-candy-md font-extrabold text-purple">
              Forgot password?
            </Link>
          </div>
          {formError && (
            <p role="alert" className={`${FIELD_ERROR} mb-3`}>
              {formError}
            </p>
          )}
          <CandyButton type="submit" size="big" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </CandyButton>
          <p className="mt-3 text-center text-candy-md font-semibold text-muted">
            New here?{" "}
            <Link href={signUpHref} className="font-extrabold text-purple">
              Sign up
            </Link>
          </p>
        </form>
      </AuthCard>

      <OrDivider />

      {googleHref ? (
        <CandyAnchor
          href={googleHref}
          target="_self"
          variant="ghost"
          size="big"
          className="mb-2.5"
        >
          Continue with Google
        </CandyAnchor>
      ) : (
        <CandyButton
          type="button"
          variant="ghost"
          size="big"
          className="mb-2.5"
          onClick={() =>
            setFormError(
              "Google sign-in isn’t configured on this deploy (missing NEXT_PUBLIC_API_BASE_URL).",
            )
          }
        >
          Continue with Google
        </CandyButton>
      )}
      <CandyLink href={magicHref} variant="gold" size="big">
        ✨ Sign in with magic link
      </CandyLink>
    </div>
  );
}
