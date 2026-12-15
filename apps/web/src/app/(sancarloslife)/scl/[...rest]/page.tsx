import { notFound } from "next/navigation";

// Any other address on homes.sancarloslife.com (the middleware rewrites the
// whole host under /scl). Sending it to notFound() here keeps it on that
// host's own not-found page (scl/not-found.tsx, or (sancarloslife)/not-found
// while the site is off), so the root not-found page never needs the request
// host and public pages stay static.
export default function SclCatchAll(): never {
  notFound();
}
