import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE, getAuthUser } from "@vabrato/lib";
import { demoOpen, demoService } from "@/lib/demo-sign-in";
import { supabaseServer } from "@/lib/supabase-server";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const supabase = await supabaseServer();
  if (await getAuthUser(supabase)) redirect("/");
  // Demo sign-in (TEMPORARY, 0052): a device that opened the private link gets a way back to it.
  // Passed only when true, so the page source of a locked device doesn't mention it.
  const demo = await demoOpen(demoService(), (await cookies()).get(DEMO_COOKIE)?.value);
  return demo ? <LoginForm demo /> : <LoginForm />;
}
