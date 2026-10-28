"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CandyButton } from "@/components/candy/CandyButton";
import { FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { forgotPassword } from "@/lib/auth/api";
import { signInHref } from "@/lib/auth/returnTo";
import { isApiError } from "@/lib/api/types";
import { AuthBackLink, AuthBrand, AuthCard } from "./AuthChrome";
import { emailOnlySchema, type EmailOnlyValues } from "./authForms";

export function ForgotPasswordScreen() {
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
      await forgotPassword(values.email);
      setSent(true);
    } catch (error) {
      setFormError(isApiError(error) ? error.message : "Couldn’t send the reset email. Try again.");
    }
  }

  return (
    <div className="px-4 pt-2 pb-10">
      <AuthBackLink href={signInHref()}>Back</AuthBackLink>
      <AuthBrand subtitle="Forgot password?" />
      <AuthCard>
        {sent ? (
          <p className="text-candy-lg font-medium">
            If that email is on an account, we’ve sent a reset link. Check your inbox.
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
              {isSubmitting ? "Sending…" : "Send reset link"}
            </CandyButton>
          </form>
        )}
      </AuthCard>
    </div>
  );
}
