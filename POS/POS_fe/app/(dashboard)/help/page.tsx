import PageTitle from "@/components/header/PageTitle";
import { requireManager } from "@/lib/auth";

export const metadata = { title: "Help" };

// Managers only: a cashier who types the address is sent to the Register
export default async function HelpPage() {
  await requireManager();
  return (
    <>
      <PageTitle title="Help" />
      <div className="stub">Help</div>
    </>
  );
}
