import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, MapPin, Clock, GraduationCap, Wallet, Share2, Check } from "lucide-react";
import { API } from "../config/api";
import SEO from "../components/SEO";
import JobDescription from "../components/JobDescription";

/* One job opening: /career/:slug (jobs are managed in Admin → Careers). */

const EMPLOYMENT_TYPE = {
  "Full-time": "FULL_TIME",
  "Part-time": "PART_TIME",
  Contract: "CONTRACTOR",
  Internship: "INTERN",
  Freelance: "CONTRACTOR",
};

export default function JobDetail() {
  const { slug } = useParams();
  // What was loaded, and for which web address; a new address shows "loading" until it arrives.
  const [result, setResult] = useState({ slug: null, state: "loading", job: null });
  const state = result.slug === slug ? result.state : "loading"; // loading | ready | missing | error
  const job = state === "ready" ? result.job : null;
  const [related, setRelated] = useState([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API}/api/careers/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async (res) => {
        if (res.status === 404) return setResult({ slug, state: "missing", job: null });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setResult({ slug, state: "ready", job: await res.json() });
        window.scrollTo(0, 0);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          console.error("Couldn't load the job:", err);
          setResult({ slug, state: "error", job: null });
        }
      });

    // Other openings, for the "More roles" list
    fetch(`${API}/api/careers`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.categories) return;
        setRelated(data.categories.flatMap((c) => c.roles).filter((r) => r.slug !== slug).slice(0, 4));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [slug]);

  const structuredData = useMemo(() => {
    if (!job) return null;
    const remote = /remote/i.test(job.location);
    return {
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: job.title,
      description: job.description || job.summary || job.title,
      datePosted: String(job.createdAt || "").slice(0, 10) || undefined,
      employmentType: EMPLOYMENT_TYPE[job.type] || "OTHER",
      hiringOrganization: { "@type": "Organization", name: "Adway Creations", sameAs: "https://adwaycreations.com" },
      jobLocation: {
        "@type": "Place",
        address: { "@type": "PostalAddress", addressLocality: job.location, addressRegion: "Kerala", addressCountry: "IN" },
      },
      ...(remote ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "India" } } : {}),
    };
  }, [job]);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${job.title} at Adway Creations`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // share sheet dismissed
    }
  };

  const applyLink = job ? `/apply?role=${encodeURIComponent(job.title)}` : "/apply";
  const meta = job
    ? [
        { icon: MapPin, label: "Location", value: job.location },
        { icon: Clock, label: "Type", value: job.type },
        { icon: GraduationCap, label: "Experience", value: job.experience },
        { icon: Wallet, label: "Salary", value: job.salary },
      ].filter((m) => m.value)
    : [];

  return (
    <>
      <SEO
        title={job ? `${job.title} | Careers at Adway Creations` : "Careers at Adway Creations"}
        description={job ? job.summary || `${job.title} (${job.type}) in ${job.location}. Join the Adway Creations team.` : undefined}
        url={`/career/${slug}`}
        structuredData={structuredData}
      />

      <section className="min-h-screen bg-black pt-28 pb-24 text-white sm:pt-36">
        <div className="mx-auto max-w-5xl px-6 lg:px-8">
          <Link to="/career#openings" className="inline-flex items-center gap-2 text-sm text-white/45 transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" /> All openings
          </Link>

          {state === "loading" && (
            <div className="mt-10 animate-pulse space-y-4" aria-busy="true">
              <div className="h-4 w-32 rounded bg-white/10" />
              <div className="h-12 w-3/4 rounded bg-white/10" />
              <div className="h-4 w-1/2 rounded bg-white/10" />
              <div className="mt-10 h-64 rounded-2xl bg-white/5" />
            </div>
          )}

          {(state === "missing" || state === "error") && (
            <div className="mt-16 max-w-xl">
              <h1 className="text-4xl font-semibold tracking-tight">
                {state === "missing" ? "This role isn't open any more" : "We couldn't load this role"}
              </h1>
              <p className="mt-4 text-white/50">
                {state === "missing"
                  ? "It may have been filled or closed. Have a look at our current openings, or send us an open application."
                  : "Please check your connection and try again in a moment."}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/career#openings" className="rounded-full bg-white px-6 py-3 text-sm font-medium text-black hover:bg-white/85">
                  See current openings
                </Link>
                <Link to="/apply?role=Open%20Application" className="rounded-full border border-white/20 px-6 py-3 text-sm font-medium hover:bg-white/10">
                  Open application
                </Link>
              </div>
            </div>
          )}

          {state === "ready" && job && (
            <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
              <article className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/40">{job.category}</p>
                <h1 className="mt-3 break-words text-4xl font-semibold leading-[1.1] tracking-[-0.02em] sm:text-5xl">{job.title}</h1>
                {job.summary && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/60">{job.summary}</p>}

                <div className="mt-8 flex flex-wrap gap-2 lg:hidden">
                  {meta.map((m) => (
                    <span key={m.label} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/70">
                      <m.icon className="h-3.5 w-3.5" /> {m.value}
                    </span>
                  ))}
                </div>

                <div className="mt-10 border-t border-white/10 pt-10">
                  {job.description ? (
                    <JobDescription text={job.description} className="text-base text-white/70 [&_p.uppercase]:text-white [&_p.uppercase]:pt-4" />
                  ) : (
                    <p className="text-white/50">Get in touch to hear more about this role.</p>
                  )}
                </div>

                <div className="mt-12 flex flex-wrap gap-3">
                  <Link
                    to={applyLink}
                    className="group inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-black transition-colors hover:bg-white/85"
                  >
                    Apply for this role <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={share}
                    className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3.5 text-sm font-medium transition-colors hover:bg-white/10"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                    {copied ? "Link copied" : "Share"}
                  </button>
                </div>
              </article>

              <aside className="hidden lg:block">
                <div className="sticky top-28 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <dl className="space-y-4">
                    {meta.map((m) => (
                      <div key={m.label} className="flex gap-3">
                        <m.icon className="mt-0.5 h-4 w-4 shrink-0 text-white/40" />
                        <div className="min-w-0">
                          <dt className="text-[11px] uppercase tracking-wider text-white/40">{m.label}</dt>
                          <dd className="mt-0.5 break-words text-sm text-white">{m.value}</dd>
                        </div>
                      </div>
                    ))}
                  </dl>
                  <Link
                    to={applyLink}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-semibold text-black transition-colors hover:bg-white/85"
                  >
                    Apply now <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </aside>
            </div>
          )}

          {state !== "loading" && related.length > 0 && (
            <div className="mt-24 border-t border-white/10 pt-12">
              <h2 className="text-2xl font-semibold tracking-tight">More openings</h2>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {related.map((r) => (
                  <Link
                    key={r.slug}
                    to={`/career/${r.slug}`}
                    className="group rounded-2xl border border-white/10 p-5 transition-colors hover:border-white/25 hover:bg-white/[0.03]"
                  >
                    <p className="font-medium text-white">{r.title}</p>
                    <p className="mt-1 text-sm text-white/40">{[r.location, r.type].filter(Boolean).join(" · ")}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs text-white/50 group-hover:text-white">
                      View role <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
