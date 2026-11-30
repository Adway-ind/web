import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { UserRound } from "lucide-react";
import { API } from "../config/api";
import amalImage from "../assets/image/person/amal.jpeg";
import anadhuImage from "../assets/image/person/anadhu.png";
import sonyImage from "../assets/image/person/sony.png";

// Shown only if the team can't be loaded (for example, the API is down).
const FALLBACK_TEAM = [
  {
    id: "anadhu",
    name: "Anadhu",
    role: "Brand Strategist",
    image: anadhuImage,
  },
  { id: "sony", name: "Sony", role: "Lead Designer", image: sonyImage },
  {
    id: "amal",
    name: "Amal P Anil",
    role: "Creative Developer",
    image: amalImage,
  },
];

/* "Our Team" on the About page. People are managed in Admin → Team. */
export default function TeamSection() {
  const { hash } = useLocation();
  const sectionRef = useRef(null);
  const [team, setTeam] = useState(null); // null = loading

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API}/api/team`, { signal: controller.signal })
      .then((res) =>
        res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`)),
      )
      .then((data) => {
        if (!Array.isArray(data)) throw new Error("Unexpected team response");
        setTeam(
          data.map((m) => ({
            ...m,
            image: m.photo ? `${API}${m.photo}` : "",
          })),
        );
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error("Couldn't load the team:", err);
        setTeam(FALLBACK_TEAM);
      });
    return () => controller.abort();
  }, []);

  // Support /about#team links (the admin's "View on site").
  useEffect(() => {
    if (hash === "#team" && team) sectionRef.current?.scrollIntoView();
  }, [hash, team]);

  // Nobody is set to show: leave the whole section out.
  if (team?.length === 0) return null;

  return (
    <section
      id="team"
      ref={sectionRef}
      className="scroll-mt-20 py-14 bg-white"
      aria-busy={!team}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-left sm:text-center max-w-5xl mx-auto mb-16">
          <span className="text-black/50 font-semibold text-sm uppercase tracking-wider">
            Our Team
          </span>
          <h2 className="mt-4 text-4xl sm:text-5xl font-medium text-black tracking-tight">
            The creative minds
          </h2>
          <p className="mt-4 text-base font-normal text-black">
            A passionate team of strategists, designers, developers, and
            marketers dedicated to building remarkable brands through creativity
            and innovation.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {!team
            ? [0, 1, 2].map((i) => (
                <div key={i} className="animate-pulse" aria-hidden="true">
                  <div className="aspect-square rounded-2xl mb-6 bg-black/5" />
                  <div className="mx-auto h-5 w-32 rounded bg-black/5" />
                  <div className="mx-auto mt-2 h-4 w-24 rounded bg-black/5" />
                </div>
              ))
            : team.map((member) => (
                <div key={member.id} className="group text-center">
                  <div className="aspect-square rounded-2xl mb-6 overflow-hidden">
                    {member.image ? (
                      <img
                        src={member.image}
                        alt={member.name}
                        loading="lazy"
                        className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-black/5">
                        <UserRound
                          className="h-20 w-20 text-black/20"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-black break-words">
                    {member.name}
                  </h3>
                  <p className="mt-1 text-sm font-normal text-black/70 break-words">
                    {member.role}
                  </p>
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}
