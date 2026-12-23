import { AdminPage, type AdminProps } from "@/components/admin/admin-page";

export default function Page(props: AdminProps) {
  return <AdminPage {...props} view="Overview" />;
}
