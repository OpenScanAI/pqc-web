import Nav from "@/components/nav";
import Footer from "@/components/footer";
import AdoptionStats from "@/components/adoption-stats";
import IntelligenceFeed from "@/components/intelligence-feed";

export const metadata = { title: "PQC Intelligence - PQCScanX" };

export default function IntelligencePage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main>
        <AdoptionStats />
        <IntelligenceFeed />
      </main>
      <Footer />
    </div>
  );
}
