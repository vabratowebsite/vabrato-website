import type { LeadKind } from "@/lib/leads";
import { LeadForm } from "@/components/forms/LeadForm";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { LiveContainer, PageBanner } from "./PageBanner";

// The three inquiry pages of www.vabrato.com (Home Valuation / What Is My
// Home Worth?, Find My Dream Home!, Help Me Relocate!): a short intro, then
// "Contact information" beside "Home specifications" / "Desired home".
// Sent as a lead (valuation or contact) with the details in the payload.

export function InquiryPage({
  title,
  crumb,
  lead,
  text,
  specsTitle,
  kind,
  topic,
}: {
  title: string;
  crumb: string;
  lead: string;
  text: string;
  specsTitle: string;
  kind: Extract<LeadKind, "valuation" | "contact">;
  topic?: string;
}) {
  return (
    <>
      <PageBanner title={title} crumbs={[{ name: crumb }]} />
      <LiveContainer>
        <p className="font-body text-[17px] font-medium text-[#282828]">{lead}</p>
        <p className="live-copy mt-1">{text}</p>
        <div className="mt-8">
          <LeadForm
            kind={kind}
            contactFields={false}
            submitLabel="Submit"
            successMessage="Thanks. A Vabrato agent will reply within one business day."
          >
            {topic && <input type="hidden" name="topic" value={topic} />}
            <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
              <fieldset className="space-y-4">
                <legend className="mb-2 font-body text-[17px] font-medium uppercase tracking-[0.02em] text-[#282828]">
                  Contact information
                </legend>
                <p className="live-copy text-[12px]">Required fields are marked *</p>
                <TextField label="Name *" name="name" autoComplete="name" required />
                <TextField
                  label="Email *"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                />
                <TextField label="Phone *" name="phone" type="tel" autoComplete="tel" required />
                <TextField
                  label={kind === "valuation" ? "Property address" : "Current address"}
                  name="address"
                  autoComplete="street-address"
                  required={kind === "valuation"}
                />
                <div className="grid grid-cols-3 gap-3">
                  <TextField label="City" name="city" autoComplete="address-level2" />
                  <TextField label="State" name="state" autoComplete="address-level1" />
                  <TextField
                    label="Zip"
                    name="zip"
                    autoComplete="postal-code"
                    inputMode="numeric"
                  />
                </div>
                <TextField label="Approximate date of move" name="moveDate" />
                <SelectField
                  label="Preferred method of contact"
                  name="preferredContact"
                  defaultValue=""
                >
                  <option value="">No preference</option>
                  <option value="phone">Phone</option>
                  <option value="email">Email</option>
                  <option value="either">Phone or Email</option>
                </SelectField>
              </fieldset>
              <fieldset className="space-y-4">
                <legend className="mb-2 font-body text-[17px] font-medium uppercase tracking-[0.02em] text-[#282828]">
                  {specsTitle}
                </legend>
                <SelectField label="Property type" name="propertyType" defaultValue="">
                  <option value="">Any</option>
                  <option value="single-family">Single Family Home</option>
                  <option value="condo-townhouse">Condominium / Townhouse</option>
                  <option value="income">Income Property</option>
                </SelectField>
                <div className="grid grid-cols-2 gap-3">
                  <SelectField label="Bedrooms" name="beds" defaultValue="">
                    <option value="">Any</option>
                    {["1", "2", "3", "4", "5+"].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField label="Bathrooms" name="baths" defaultValue="">
                    <option value="">Any</option>
                    {["1", "2", "3", "4", "5+"].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </SelectField>
                </div>
                <TextField label="Square footage" name="sqft" inputMode="numeric" />
                <TextArea label="Additional comments" name="message" />
              </fieldset>
            </div>
          </LeadForm>
        </div>
      </LiveContainer>
    </>
  );
}
