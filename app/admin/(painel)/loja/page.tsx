import { SettingsForm } from "@/components/admin/SettingsForm";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/repo";
import { superfreteReady } from "@/lib/shipping";

export const metadata = { title: "Loja" };

export default async function StoreSettingsPage() {
  await requireUser();
  const settings = getSettings();
  return <SettingsForm settings={settings} superfrete={superfreteReady(settings.shipping)} />;
}
