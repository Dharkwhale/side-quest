"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CandyButton } from "@/components/candy/CandyButton";
import { FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { requestMagicLink } from "@/lib/auth/api";
import { safeReturnTo, signInHref } from "@/lib/auth/returnTo";
import { isApiError } from "@/lib/api/types";
import { AuthBackLink, AuthBrand, AuthCard } from "./AuthChrome";
import { emailOnlySchema, type EmailOnlyValues } from "./authForms";

export function MagicLinkScreen({ next }: { next?: string | null }) {
  const returnTo = safeReturnTo(next);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EmailOnlyValues>({
    resolver: zodResolver(emailOnlySchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: EmailOnlyValues) {
    setFormError(null);
    try {
      await requestMagicLink(values.email, returnTo);
      setSent(true);
    } catch (error) {
      setFormError(
        isApiError(error)
          ? error.message
          : "Couldn’t send the magic link. Try again.",
      );
    }
  }

  return (
    <div className="px-4 pt-2 pb-10">
      <AuthBackLink href={signInHref(returnTo)}>Back</AuthBackLink>
      <AuthBrand subtitle="Magic link" />
      <p className="mb-3 -mt-2 text-candy-md font-semibold text-muted">
        We’ll email you a link to sign in — no password.
      </p>
      <AuthCard>
        {sent ? (
          <p className="text-candy-lg font-medium">
            Check your email and open the link on this device. You’ll land on a
            Sign in button — tap it to finish (so preview bots don’t use up the
            link).
          </p>
        ) : (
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
            {formError && (
              <p role="alert" className={`${FIELD_ERROR} mb-3`}>
                {formError}
              </p>
            )}
            <CandyButton type="submit" size="big" disabled={isSubmitting}>
              {isSubmitting ? "Sending…" : "Send magic link"}
            </CandyButton>
          </form>
        )}
      </AuthCard>
    </div>
  );
}
