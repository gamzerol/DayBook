import type { Metadata } from "next";
import Link from "next/link";

import { AuthFormHeader } from "@/features/auth/components/auth-form-header";
import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = {
  title: "Create an account | DayBook",
  description: "Start organizing your life with DayBook.",
};

export default function RegisterPage() {
  return (
    <div>
      <AuthFormHeader
        title="Create your account"
        description="A more intentional and organized everyday life starts here."
      />

      <RegisterForm />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
