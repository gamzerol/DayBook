import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in | DayBook",
  description: "Sign in to your DayBook account.",
};

export default function LoginPage() {
  return (
    <div>
      <h1>Welcome back</h1>
      <p>Sign in to your DayBook account.</p>
    </div>
  );
}
