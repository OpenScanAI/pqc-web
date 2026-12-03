import Nav from "@/components/nav";
import Footer from "@/components/footer";
import ReportsList from "@/components/reports-list";

export const metadata = { title: "Reports - PQCScanX" };

export default function ReportsPage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main>
        <ReportsList />
      </main>
      <Footer />
    </div>
  );
}
