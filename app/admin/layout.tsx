import { Sidebar } from "@/components/admin/sidebar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-shell min-h-screen lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)]">
    <Sidebar />
    <main className="mx-auto w-full min-w-0 max-w-[1500px] px-4 pb-10 sm:px-6 xl:px-8">{children}</main>
  </div>;
}
