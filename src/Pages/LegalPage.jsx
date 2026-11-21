import { Link } from "react-router-dom";
import SEO from "../components/SEO";
import Footer from "../components/Footer";
import {
  legalDocuments,
  LEGAL_VERSION,
  LEGAL_EMAIL,
  LEGAL_NOTICE,
} from "../lib/legal";

export default function LegalPage({ kind }) {
  const document = legalDocuments[kind];
  return (
    <>
      <SEO
        title={document.title}
        description={document.description}
        url={"/" + kind}
        noindex
      />
      <main className="max-w-4xl mx-auto px-4 py-6 sm:px-8 sm:py-10">
        <Link to="/" className="text-green-800 underline">
          Back to marketplace
        </Link>
        <header className="mt-6">
          <p className="text-sm font-semibold text-green-800">
            ABAROVIA · Version {LEGAL_VERSION}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">
            {document.title}
          </h1>
          <p className="mt-4 text-stone-600">{document.description}</p>
          <p
            role="note"
            className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed"
          >
            {LEGAL_NOTICE}
          </p>
        </header>
        <nav aria-label="Policy sections" className="flex flex-wrap gap-2 my-6">
          {document.sections.map(([id, title]) => (
            <a
              key={id}
              href={"#" + id}
              className="border rounded-full px-3 py-2 text-sm text-green-900 hover:bg-green-50"
            >
              {title}
            </a>
          ))}
        </nav>
        <div className="space-y-8">
          {document.sections.map(([id, title, paragraphs]) => (
            <section key={id} id={id} className="scroll-mt-44">
              <h2 className="text-xl font-bold mb-3">{title}</h2>
              {paragraphs.map((text) => (
                <p key={text} className="mt-3 leading-7 text-stone-700">
                  {text}
                </p>
              ))}
            </section>
          ))}
        </div>
        <section className="mt-8 border-t pt-6">
          <h2 className="text-xl font-bold">Contact ABAROVIA</h2>
          <a
            className="block mt-3 text-green-800 underline break-all"
            href={"mailto:" + LEGAL_EMAIL}
          >
            {LEGAL_EMAIL}
          </a>
          <p className="mt-4 text-sm">
            <Link
              className="underline text-green-800"
              to={kind === "terms" ? "/privacy" : "/terms"}
            >
              {kind === "terms"
                ? "Read the Privacy Policy"
                : "Read the Terms and Conditions"}
            </Link>
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
