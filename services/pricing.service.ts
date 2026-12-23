import { z } from "zod";
import { resort } from "@/config/resort.config";
import { schedule } from "@/lib/dates";

const { addons, capacity, packages } = resort;
const quantity = (max: number) => z.number().int().min(0).max(max).default(0);
export const packageKey = z.enum(packages.map(p => p.key));
export const staySchema = z.object({
  packageKey,
  date: z.iso.date(),
  guestCount: z.number().int().min(1).max(capacity.maximum),
  mattress: quantity(addons.mattress.max),
  videoke: quantity(addons.videoke.max),
  grill: quantity(addons.grill.max),
});

export function quote(input: z.input<typeof staySchema>) {
  const values = staySchema.parse(input);
  const stay = packages.find(p => p.key === values.packageKey)!;
  const line = (key: keyof typeof addons, name: string, quantity: number) => ({
    addon_key: key, addon_name: name, quantity, unit_price_centavos: addons[key].rate,
  });
  const lines = [
    line("extraGuest", "Extra guest", Math.max(0, values.guestCount - capacity.included)),
    line("mattress", "Extra mattress", values.mattress),
    line("videoke", "Videoke", values.videoke),
    line("grill", "Grill", values.grill),
  ].filter(item => item.quantity > 0);
  const extras = lines.reduce((sum, item) => sum + item.quantity * item.unit_price_centavos, 0);
  const total = stay.rate + extras;
  return {
    lines, total, downpayment: Math.ceil(total / 2),
    snapshot: {
      ...schedule(values.date, stay),
      package_key: stay.key, package_name: stay.name, guest_count: values.guestCount,
      base_rate_centavos: stay.rate, addons_total_centavos: extras,
    },
  };
}
