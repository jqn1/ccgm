import type { Metadata } from "next";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const nextParam = sp.next;
  const next = typeof nextParam === "string" ? nextParam : undefined;

  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 px-4 py-10">
      <LoginForm next={next} />
    </div>
  );
}
