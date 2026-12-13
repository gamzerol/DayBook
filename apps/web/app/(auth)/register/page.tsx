import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create an account | DayBook",
  description: "Start organizing your life with DayBook.",
};

export default function RegisterPage() {
  return (
    <div>
      <h1>Create your account</h1>
      <p>Make time for what matters.</p>
    </div>
  );
}
