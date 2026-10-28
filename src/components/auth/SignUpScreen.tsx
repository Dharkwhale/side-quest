"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CandyButton } from "@/components/candy/CandyButton";
import { FIELD_ERROR, FIELD_INPUT, FIELD_LABEL } from "@/components/candy/field";
import { signup } from "@/lib/auth/api";
import { APP_NAME } from "@/lib/tokens";
import { safeReturnTo, signInHref } from "@/lib/auth/returnTo";
import { isApiError } from "@/lib/api/types";
import { AuthBackLink, AuthBrand, AuthCard } from "./AuthChrome";
import { signUpSchema, type SignUpValues } from "./authForms";

export function SignUpScreen({ next }: { next?: string | null }) {
  const router = useRouter();
  const returnTo = safeReturnTo(next);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  async function onSubmit(values: SignUpValues) {
    setFormError(null);
    try {
      await signup({ email: values.email, password: values.password, name: values.name });
      const q = new URLSearchParams({ email: values.email });
      if (returnTo !== "/discover") q.set("next", returnTo);
      router.push(`/sign-up/verify?${q}`);
    } catch (error) {
      setFormError(isApiError(error) ? error.message : "Couldn’t create your account. Try again.");
    }
  }

  return (
    <div className="px-4 pt-2 pb-10">
      <AuthBackLink href={signInHref(returnTo)}>Back</AuthBackLink>
      <AuthBrand subtitle={`Create your ${APP_NAME} account`} />
      <AuthCard>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <label className={FIELD_LABEL}>
            Name
            <input
              type="text"
              autoComplete="name"
              className={FIELD_INPUT}
              aria-invalid={!!errors.name}
              {...register("name")}
            />
            {errors.name && <p className={FIELD_ERROR}>{errors.name.message}</p>}
          </label>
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
            {isSubmitting ? "Creating…" : "Create account"}
          </CandyButton>
          <p className="mt-3 text-center text-candy-md font-semibold text-muted">
            Have an account?{" "}
            <Link href={signInHref(returnTo)} className="font-extrabold text-purple">
              Sign in
            </Link>
          </p>
        </form>
      </AuthCard>
    </div>
  );
}
