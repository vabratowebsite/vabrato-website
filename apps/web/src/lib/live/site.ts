// Navigation, social links and contact rows as they appear on www.vabrato.com,
// with the new site's pages added where the live menu has no equivalent.

export interface LiveNavItem {
  label: string;
  href: string;
  children?: { label: string; href: string }[];
}

/** Main menu (live: Properties · About Vabrato · Testimonials · Explore · Contact Us). */
export const LIVE_NAV: LiveNavItem[] = [
  {
    label: "Properties",
    href: "/properties",
    children: [
      { label: "For Sale", href: "/properties" },
      { label: "Sold Listings", href: "/properties#sold" },
      { label: "Search All Homes", href: "/search" },
      { label: "Open Houses", href: "/open-houses" },
    ],
  },
  {
    label: "About Vabrato",
    href: "/about",
    children: [
      { label: "Mark Martinho", href: "/team/mark-martinho" },
      { label: "Viv Kelvin", href: "/team/viv-kelvin" },
      { label: "Shermaine Benolirao", href: "/team/shermaine-benolirao" },
      { label: "Cedrick Velasco", href: "/team/cedrick-velasco" },
      { label: "Connie Gravagno", href: "/team/connie-gravagno" },
      { label: "Rachanee Munar", href: "/team/rachanee-munar" },
      { label: "We Can Transform Your Home", href: "/transform" },
    ],
  },
  { label: "Testimonials", href: "/testimonials" },
  {
    label: "Explore",
    href: "/explore",
    children: [
      { label: "Blog", href: "/insights" },
      { label: "VLOG", href: "/vlogs" },
      { label: "Latest Videos", href: "/latest-video" },
      { label: "Neighborhoods", href: "/neighborhoods" },
      { label: "Buyers", href: "/buyers" },
      { label: "Sellers", href: "/sellers" },
      { label: "Financing", href: "/financing" },
    ],
  },
  { label: "Contact Us", href: "/contact" },
];

/** Footer menu (live order, plus the legal pages the new site needs). */
export const LIVE_FOOTER_NAV = [
  { label: "Home Valuation", href: "/home-valuation" },
  { label: "Properties", href: "/properties" },
  { label: "About Vabrato", href: "/about" },
  { label: "Explore", href: "/explore" },
  { label: "Contact Us", href: "/contact" },
];

export const LIVE_LEGAL_NAV = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Accessibility", href: "/accessibility" },
  { label: "Sitemap", href: "/sitemap" },
];

export type SocialNetwork = "facebook" | "instagram" | "youtube" | "yelp" | "linkedin";

export const LIVE_SOCIAL: { network: SocialNetwork; label: string; href: string }[] = [
  { network: "facebook", label: "Facebook", href: "https://www.facebook.com/VabratoRealEstate" },
  {
    network: "instagram",
    label: "Instagram",
    href: "https://www.instagram.com/vabratorealestate/",
  },
  {
    network: "youtube",
    label: "YouTube",
    href: "https://www.youtube.com/channel/UCK5b9EEXChGFvuo-0XdaLsg",
  },
  {
    network: "yelp",
    label: "Yelp",
    href: "https://www.yelp.com/biz/vabrato-real-estate-services-redwood-city-2",
  },
];
