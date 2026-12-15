import AuthForm from "../components/auth-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const { mode } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <AuthForm initialMode={mode === "register" ? "register" : "login"} />
    </main>
  );
}
