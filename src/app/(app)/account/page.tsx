import { redirect } from "next/navigation";

/** The account page moved into Settings. The part after # (like #settings) is kept by the browser and handled there. */
export default function AccountPage() {
  redirect("/settings");
}
