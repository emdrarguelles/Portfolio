import { About } from "@/components/About";
import { BackToTop } from "@/components/BackToTop";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { GentleScroll } from "@/components/GentleScroll";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { MessageOptions } from "@/components/MessageOptions";
import { Nearby } from "@/components/Nearby";
import { Questions } from "@/components/Questions";
import { Services } from "@/components/Services";
import { WhyUs } from "@/components/WhyUs";
import { getCatalog } from "@/lib/catalog";
import { getSuggestions } from "@/lib/nearby";
import { getQuestions } from "@/lib/questions";
import { getStructuredData } from "@/lib/structured-data";
import { todayInCebu } from "@/lib/today";

// The brochure, panel by panel: cover, about us and hours, services, contact.
// Why us, the things to do nearby, and the questions are ours; the brochure's machine panel shares the Why us section.
// The menu board carries the notes on full service and self-service. The brochure's delivery offer is left out:
// the shop doesn't deliver to the public.
export default async function HomePage() {
  const catalog = await getCatalog();

  return (
    <>
      <script
        type="application/ld+json"
        // "<" is escaped so no text in the data can ever close the script tag
        dangerouslySetInnerHTML={{ __html: JSON.stringify(getStructuredData(catalog)).replace(/</g, "\\u003c") }}
      />
      <Header />
      {/* On phones this box scrolls instead of the whole page (see globals.css) */}
      <div className="scroller">
        <div className="page">
          <main id="main">
            <Hero catalog={catalog} />
            <About />
            <WhyUs catalog={catalog} />
            <Services catalog={catalog} />
            <Nearby suggestions={getSuggestions()} builtOn={todayInCebu()} />
            <Questions questions={getQuestions(catalog)} />
            <Contact />
          </main>
          <Footer />
          <BackToTop />
        </div>
      </div>
      <GentleScroll />
      <MessageOptions />
    </>
  );
}
