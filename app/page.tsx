import type { Metadata } from "next";
import SitePage from "@/components/site/SitePage";
import Hero from "@/components/home/Hero";
import LineupWall from "@/components/home/LineupWall";
import HowItWorks from "@/components/home/HowItWorks";
import TrustedBy from "@/components/home/TrustedBy";
import Features from "@/components/home/Features";
import SellItOut from "@/components/home/SellItOut";
const title = "Tikkitte | Sell tickets to your events in Ghana";
const description =
  "Tickets, check-in and payouts in one place. Built in Ghana for the promoters, venues and artists behind the night. List your event for free.";
// No openGraph here: it would replace the layout's whole openGraph block,
// preview image included. Next fills og:title and og:description from these.
export const metadata: Metadata = {
  title,
  description,
};
export default function Home() {
  return (
    <SitePage hero={<Hero />}>
      <main>
        <LineupWall />
        <HowItWorks />
        <TrustedBy />
        <Features />
        <SellItOut />
      </main>
    </SitePage>
  );
}
