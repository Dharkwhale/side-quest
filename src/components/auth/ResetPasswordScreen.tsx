"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CandyButton } from "@/components/candy/CandyButton";
import { FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { resetPassword } from "@/lib/auth/api";
import { signInHref } from "@/lib/auth/returnTo";
import { isApiError } from "@/lib/api/types";
import { AuthBackLink, AuthBrand, AuthCard } from "./AuthChrome";
import { resetSchema, type ResetValues } from "./authForms";

export function ResetPasswordScreen({ token }: { token: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  if (!token) {
    return (
      <div className="px-4 pt-2 pb-10">
        <AuthBackLink href={signInHref()}>Back</AuthBackLink>
        <AuthBrand subtitle="Reset password" />
        <AuthCard>
          <p className="text-candy-lg font-medium">
            Open the link from your email to choose a new password.
          </p>
        </AuthCard>
      </div>
    );
  }

  async function onSubmit(values: ResetValues) {
    setFormError(null);
    try {
      await resetPassword(token, values.password);
      router.replace("/sign-in");
    } catch (error) {
      setFormError(isApiError(error) ? error.message : "Couldn’t reset that password. Try again.");
    }
  }

  return (
    <div className="px-4 pt-2 pb-10">
      <AuthBackLink href={signInHref()}>Back</AuthBackLink>
      <AuthBrand subtitle="Choose a new password" />
      <AuthCard>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <label className={FIELD_LABEL}>
            New password
            <input
              type="password"
              autoComplete="new-password"
              className={FIELD_INPUT}
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            {errors.password && <p className={FIELD_ERROR}>{errors.password.message}</p>}
          </label>
          <label className={FIELD_LABEL}>
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              className={FIELD_INPUT}
              aria-invalid={!!errors.confirmPassword}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p className={FIELD_ERROR}>{errors.confirmPassword.message}</p>
            )}
          </label>
          {formError && (
            <p role="alert" className={`${FIELD_ERROR} mb-3`}>
              {formError}
            </p>
          )}
          <CandyButton type="submit" size="big" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save password"}
          </CandyButton>
        </form>
      </AuthCard>
    </div>
  );
}
