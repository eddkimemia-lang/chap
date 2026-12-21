import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AddressManager, type AddressRow } from "@/components/account/AccountForms";

export default async function AccountAddressesPage() {
  const user = await requireUser("/account/addresses");
  const [addresses, zones] = await Promise.all([
    db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }),
    db.deliveryZone.findMany({ where: { active: true }, orderBy: { county: "asc" }, select: { county: true } }),
  ]);

  const rows: AddressRow[] = addresses.map((a) => ({
    id: a.id,
    label: a.label,
    county: a.county,
    town: a.town,
    estate: a.estate,
    building: a.building,
    directions: a.directions,
    phone: a.phone,
    isDefault: a.isDefault,
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-ink-900">Delivery addresses</h1>
        <p className="mt-1 text-sm text-ink-500">Save your favourite delivery spots for faster checkout. Your default address is pre-filled at checkout.</p>
      </div>
      <AddressManager addresses={rows} counties={zones.map((z) => z.county)} />
    </div>
  );
}
