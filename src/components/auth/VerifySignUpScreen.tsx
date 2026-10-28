"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CandyButton } from "@/components/candy/CandyButton";
import { FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { verifySignup } from "@/lib/auth/api";
import { safeReturnTo, signInHref } from "@/lib/auth/returnTo";
import { isApiError } from "@/lib/api/types";
import { AuthBackLink, AuthBrand, AuthCard } from "./AuthChrome";
import { verifySchema, type VerifyValues } from "./authForms";

export function VerifySignUpScreen({
  email,
  next,
}: {
  email: string;
  next?: string | null;
}) {
  const router = useRouter();
  const returnTo = safeReturnTo(next);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VerifyValues>({
    resolver: zodResolver(verifySchema),
    defaultValues: { code: "" },
  });

  if (!email) {
    return (
      <div className="px-4 pt-2 pb-10">
        <AuthBackLink href="/sign-up">Back</AuthBackLink>
        <AuthBrand subtitle="Check your email" />
        <AuthCard>
          <p className="text-candy-lg font-medium">
            Start from Sign up so we know which email to verify.
          </p>
          <CandyButton
            type="button"
            size="big"
            className="mt-4"
            onClick={() => router.replace("/sign-up")}
          >
            Go to Sign up
          </CandyButton>
        </AuthCard>
      </div>
    );
  }

  async function onSubmit(values: VerifyValues) {
    setFormError(null);
    try {
      await verifySignup(email, values.code);
      router.replace(returnTo);
    } catch (error) {
      setFormError(isApiError(error) ? error.message : "That code didn’t work. Try again.");
    }
  }

  return (
    <div className="px-4 pt-2 pb-10">
      <AuthBackLink href={signInHref(returnTo)}>Back</AuthBackLink>
      <AuthBrand subtitle="Enter your code" />
      <p className="mb-3 -mt-2 text-candy-md font-semibold text-muted">
        We sent a code to <span className="text-ink">{email}</span>
      </p>
      <AuthCard>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <label className={FIELD_LABEL}>
            Verification code
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className={FIELD_INPUT}
              aria-invalid={!!errors.code}
              {...register("code")}
            />
            {errors.code && <p className={FIELD_ERROR}>{errors.code.message}</p>}
          </label>
          {formError && (
            <p role="alert" className={`${FIELD_ERROR} mb-3`}>
              {formError}
            </p>
          )}
          <CandyButton type="submit" size="big" disabled={isSubmitting}>
            {isSubmitting ? "Verifying…" : "Verify"}
          </CandyButton>
        </form>
      </AuthCard>
    </div>
  );
}
