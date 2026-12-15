import { NotFoundBody } from "@/components/NotFoundBody";

// homes.sancarloslife.com while `site_scl_enabled` is off: the SCL layout
// itself calls notFound(), which lands here, outside that layout. A bare page
// whose links work on that host.
export const metadata = { title: "Page not found | Vabrato", robots: { index: false, follow: false } };

export default function SclGroupNotFound() {
  return (
    <main id="main" className="flex-1">
      <NotFoundBody site="sancarloslife" />
    </main>
  );
}
