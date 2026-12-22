import type { SchemaField } from "@/components/ui/SchemaForm";

export const CAMPAIGN_TYPES = ["FLASH", "DAILY", "WEEKLY", "WEEKEND", "SEASONAL", "CATEGORY", "GENERAL"] as const;
export type CampaignType = (typeof CAMPAIGN_TYPES)[number];

export type CampaignFormValues = {
  id?: string;
  name?: string;
  slug?: string | null;
  headline?: string;
  subheading?: string | null;
  type?: string;
  startsAt?: Date;
  endsAt?: Date;
  bannerUrl?: string | null;
  ctaText?: string | null;
  ctaUrl?: string | null;
  homepagePriority?: number;
  showCountdown?: boolean;
  active?: boolean;
};

function toLocalInput(d: Date): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** Field schema for creating or editing a Super Deals campaign (matches saveCampaignAction). */
export function campaignFields(campaign?: CampaignFormValues): SchemaField[] {
  const now = Date.now();
  const start = campaign?.startsAt ?? new Date(now + 60 * 60 * 1000);
  const end = campaign?.endsAt ?? new Date(now + 3 * 24 * 60 * 60 * 1000);
  const editing = !!campaign?.id;

  const fields: SchemaField[] = [];
  if (editing) fields.push({ name: "id", type: "hidden", defaultValue: campaign!.id });

  fields.push(
    { name: "name", label: "Campaign name", type: "text", required: true, defaultValue: campaign?.name ?? "", placeholder: "e.g. Weekend Flash Sale" },
    {
      name: "type",
      label: "Campaign type",
      type: "select",
      defaultValue: campaign?.type ?? "GENERAL",
      options: CAMPAIGN_TYPES.map((t) => ({ value: t, label: t.charAt(0) + t.slice(1).toLowerCase() })),
    },
    { name: "headline", label: "Headline", type: "text", required: true, defaultValue: campaign?.headline ?? "", full: true, placeholder: "e.g. Up to 40% off laptops & phones" },
    { name: "subheading", label: "Subheading", type: "text", defaultValue: campaign?.subheading ?? "", full: true, placeholder: "Short supporting line shown under the headline" },
    { name: "slug", label: "URL slug", type: "text", defaultValue: campaign?.slug ?? "", placeholder: "auto-generated from the name", hint: "The public deal page is /deals/{slug}" },
    { name: "homepagePriority", label: "Homepage priority", type: "number", defaultValue: campaign?.homepagePriority ?? 0, hint: "Higher numbers are featured first on the homepage" },
    { name: "startsAt", label: "Starts at", type: "datetime-local", required: true, defaultValue: toLocalInput(start) },
    { name: "endsAt", label: "Ends at", type: "datetime-local", required: true, defaultValue: toLocalInput(end) },
    {
      name: "bannerUrl",
      label: "Campaign banner",
      type: "images",
      single: true,
      full: true,
      defaultValue: campaign?.bannerUrl ?? "",
      hint: "Upload a wide banner image (recommended 1600 × 600) or paste an image URL.",
    },
    { name: "ctaText", label: "Button text", type: "text", defaultValue: campaign?.ctaText ?? "", placeholder: "Shop the sale" },
    { name: "ctaUrl", label: "Button link", type: "text", defaultValue: campaign?.ctaUrl ?? "/deals", placeholder: "/deals or /category/electronics" },
    { name: "showCountdown", label: "Show countdown timer", type: "checkbox", defaultValue: campaign?.showCountdown ?? true, hint: "Display days/hours/minutes remaining on the deal page" },
    { name: "active", label: "Campaign active", type: "checkbox", defaultValue: campaign?.active ?? true, hint: "Untick to pause the campaign without deleting it" },
  );
  return fields;
}
