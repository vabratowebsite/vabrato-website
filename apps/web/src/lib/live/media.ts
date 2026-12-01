// Images and video carried over from the WordPress site (www.vabrato.com).
//
// Every file keeps its WordPress path as its key, so
//   https://www.vabrato.com/wp-content/uploads/2022/08/x.jpg
// lives in the R2 bucket `vabrato-web` as `wp-content/uploads/2022/08/x.jpg`.
// Set NEXT_PUBLIC_MEDIA_BASE_URL to the bucket's public domain (for example
// https://media.vabrato.com) once the upload is done. Until then the same
// paths load from the live WordPress site, so nothing breaks before the
// upload. The variable must be set before the DNS cutover.
//
// No MLS listing photos go through here (MLS rules): listing photos come from
// the feed only.

export const MEDIA_BASE = (
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? "https://www.vabrato.com"
).replace(/\/+$/, "");

/** Absolute URL for a carried-over file, from its WordPress path ("wp-content/..."). */
export function media(path: string): string {
  return `${MEDIA_BASE}/${path.replace(/^\/+/, "")}`;
}

const LIVE_URL = /https?:\/\/(?:www\.)?vabrato\.com(\/[^"'\s)<>]*)?/g;

/**
 * Rewrites HTML copied from the WordPress site: file links point at the media
 * base, page links become site-relative (the same paths exist here or
 * redirect, see next.config.ts).
 */
export function rewriteLiveHtml(html: string): string {
  return html.replace(LIVE_URL, (_m, path: string | undefined) => {
    if (path?.startsWith("/wp-content/")) return media(path);
    return path || "/";
  });
}

/** Theme and upload files used by the page designs. */
export const LIVE_IMAGES = {
  logo: "/brand/vabrato-logo.png",
  heroPoster: media("wp-content/uploads/2021/02/slide1.jpg"),
  innerBanner: media("wp-content/uploads/2021/02/slide1.jpg"),
  aboutBanner: media("wp-content/themes/vabrato.com/images/about-us/about-us-banner.jpg"),
  agentBanner: media("wp-content/themes/vabrato.com/images/agent-details/ad-banner.jpg"),
  transformBanner: media("wp-content/themes/vabrato.com/images/ip-wycth/ip-banner-wycth.jpg"),
  welcome: media("wp-content/themes/vabrato.com/images/welc-img.jpg"),
  meetVideo: media("wp-content/themes/vabrato.com/images/video-of-the-week.jpg"),
  playButton: media("wp-content/themes/vabrato.com/images/play-btn.png"),
  testimonialsBg: media("wp-content/themes/vabrato.com/images/testi-bg.jpg"),
  testimonialsPhoto: media("wp-content/themes/vabrato.com/images/testi-new.jpg"),
  newsBg: media("wp-content/themes/vabrato.com/images/blog-bg.jpg"),
  connectBg: media("wp-content/themes/vabrato.com/images/agent-details/cu-bg.jpg"),
  messageBg: media("wp-content/themes/vabrato.com/images/agent-details/exp-cf-bg.jpg"),
  transformBefore: media("wp-content/uploads/2022/08/Seminole-Dining-Room-Before.jpg"),
  transformAfter: media("wp-content/uploads/2022/08/Seminole-Dining-Room-After.jpg"),
} as const;

/** The home page's background video (Vimeo file; copied to R2 as external/vimeo/hero-745683691-1080p.mp4). */
export const HERO_VIDEO = process.env.NEXT_PUBLIC_MEDIA_BASE_URL
  ? media("external/vimeo/hero-745683691-1080p.mp4")
  : "https://player.vimeo.com/progressive_redirect/playback/745683691/rendition/1080p/file.mp4?loc=external&signature=b155e3928f664431f4f87164db2deff63db17be52b42964e2f8fd32d07880c64";

/** A www.vabrato.com file URL mapped to the media base (other URLs unchanged). */
export function fromLive(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = /^https?:\/\/(?:www\.)?vabrato\.com\/(wp-content\/.+)$/.exec(url);
  return m ? media(m[1]!) : url;
}
