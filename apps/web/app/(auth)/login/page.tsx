import type { Metadata } from "next";
import Link from "next/link";

import { AuthFormHeader } from "@/features/auth/components/auth-form-header";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Sign in | DayBook",
  description: "Sign in to your DayBook account.",
};

export default function LoginPage() {
  return (
    <div>
      <AuthFormHeader
        title="Welcome back"
        description="Sign in to your account and make the most of your day."
      />
      <LoginForm />

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}
