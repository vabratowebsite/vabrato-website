"use server";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { DEMO_COOKIE } from "@vabrato/lib";
import { demoService, demoSignIn } from "@/lib/demo-sign-in";
import { verifyMlsAccess } from "@/lib/mls-access";
import { supabaseServer } from "@/lib/supabase-server";

// Demo sign-in (TEMPORARY: removed before launch, with migration 0052).

/**
 * One tap on the demo page: sign this browser in as the chosen account. A
 * device without the current private link gets "not found", as on the page
 * itself. Staff land in the console; sellers and buyers are sent to the
 * website, which finishes the sign-in there.
 */
export async function demoSignInAction(form: FormData): Promise<void> {
  const cookie = (await cookies()).get(DEMO_COOKIE)?.value;
  // One cookie client for the sign-in and the check that follows it.
  let session: Awaited<ReturnType<typeof supabaseServer>> | undefined;
  const result = await demoSignIn(
    { service: demoService(), session: async () => (session ??= await supabaseServer()), siteUrl: process.env.PUBLIC_SITE_URL },
    cookie,
    form.get("account"),
  );
  if (result.kind === "locked") notFound();
  if (result.kind === "failed") redirect("/demo?error=1");
  if (result.kind === "website") redirect(result.url);
  if (session) await verifyMlsAccess(session);
  redirect("/");
}
