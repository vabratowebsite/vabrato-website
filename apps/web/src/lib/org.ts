// Vabrato business details (SPEC <organization>). Shown in the footer of every
// vabrato.com page and in Organization JSON-LD.

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://vabrato.com").replace(/\/+$/, "");

export const ORG = {
  name: "Vabrato Real Estate Services",
  corporateDre: "02142060",
  designatedBroker: { name: "Mark Martinho", dre: "01372898" },
  address: {
    street: "935 Chestnut St",
    city: "San Carlos",
    region: "CA",
    postalCode: "94070",
  },
  // The two numbers published on www.vabrato.com (footer and Contact Us).
  phones: [
    { label: "Mark Martinho", number: "650.346.1595", placeholder: false },
    { label: "Viv Kelvin", number: "650.291.7241", placeholder: false },
  ],
  emails: ["mark@vabrato.com", "viv@vabrato.com"],
} as const;

export const ORG_ADDRESS_LINE = `${ORG.address.street}, ${ORG.address.city}, ${ORG.address.region} ${ORG.address.postalCode}`;

/** Broker disclosure required in every vabrato.com footer (review item 2). */
export const BROKER_DISCLOSURE = `${ORG.name} · DRE #${ORG.corporateDre} · ${ORG.designatedBroker.name}, Designated Broker, DRE #${ORG.designatedBroker.dre}`;

/**
 * CSLB contractor license for the "Transform your home" service (review
 * item 3). www.vabrato.com shows Mark Martinho's "GC Lic. # 1088685" on his
 * profile; to be confirmed as the license for this service.
 */
export const CSLB_LICENSE = { number: "1088685", holder: "Mark Martinho", placeholder: false } as const;
