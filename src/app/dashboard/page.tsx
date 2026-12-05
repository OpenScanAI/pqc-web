import Nav from "@/components/nav";
import Footer from "@/components/footer";
import DashboardClient from "@/components/dashboard-client";
import BatchClient from "@/components/batch-client";

export const metadata = { title: "Dashboard - PQCScanX" };

export default function DashboardPage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main>
        <DashboardClient />
        <BatchClient />
      </main>
      <Footer />
    </div>
  );
}
