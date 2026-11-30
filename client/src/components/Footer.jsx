import { Link } from "react-router-dom";
import { Mail, Phone, MapPin, ArrowUpRight, Heart } from "lucide-react";
import LogoWhite from "../assets/image/logo/adway-b-01.png";
import LogoBlack from "../assets/image/logo/adway-w-01.png";

export default function Footer() {
  return (
    <footer className="bg-white text-black">
      {/* CTA Section */}
      <div className="border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <h2 className="text-3xl md:text-4xl font-semibold text-black leading-tight">
                Ready to elevate your brand?
              </h2>
              <p className="text-lg font-normal text-black/60">
                Let's create something extraordinary together.
              </p>
              <p className="text-base font-normal text-black leading-relaxed">
                Whether you're launching a new brand, refreshing an existing
                one, or looking to expand your digital presence, our team is
                ready to help you achieve your goals with strategic creativity
                and proven expertise.
              </p>
            </div>

            <Link
              to="/contact"
              className="group shrink-0 flex items-center justify-center gap-2 px-8 py-4 bg-black text-white rounded-full font-semibold hover:bg-black/90 transition-all duration-300 shadow-lg hover:shadow-xl w-full sm:w-auto"
            >
              Start a Project
              <ArrowUpRight className="w-5 h-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Footer */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 sm:gap-12 lg:gap-16">
          {/* Brand */}
          <div>
            <Link to="/" className="inline-block">
              <img
                src={LogoBlack}
                alt="Adway Studio"
                className="h-auto w-[180px] sm:w-[200px]"
              />
            </Link>
            <p className="mt-5 text-sm font-normal text-black/80 leading-relaxed text-left">
              We craft brands that resonate, inspire, and leave lasting
              impressions. Your vision, our expertise.
            </p>
            {/* <p className="mt-3 text-black/80 text-[14px] font-normal leading-relaxed text-justify">
              Adway is a full-service creative agency specializing in brand strategy, visual identity design, digital marketing, and web development. We partner with businesses worldwide to create compelling brand experiences that drive growth and build lasting customer relationships.
            </p> */}
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-black mb-5">
              Navigation
            </h4>
            <ul className="space-y-3">
              {[
                { label: "Home", path: "/" },
                { label: "About Us", path: "/about" },
                { label: "Services", path: "/services" },
                { label: "Portfolio", path: "/portfolio" },
                { label: "Career", path: "/career" },
                { label: "Social", path: "/social" },
                { label: "Contact", path: "/contact" },
              ].map((link) => (
                <li key={link.path}>
                  <Link
                    to={link.path}
                    className="text-sm font-normal leading-6 text-black hover:text-black/60 transition-colors duration-300"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Services */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-black mb-5">
              Services
            </h4>
            <ul className="space-y-3">
              {[
                "Brand Strategy",
                "Visual Identity",
                "Digital Design",
                "Motion Graphics",
                "Brand Guidelines",
              ].map((service) => (
                <li key={service}>
                  <Link
                    to="/services"
                    className="text-sm font-normal leading-6 text-black hover:text-black/60 transition-colors duration-300"
                  >
                    {service}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-black mb-5">
              Get in Touch
            </h4>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <Mail className="w-5 h-5 shrink-0 mt-[3px] text-black/60" />
                <span className="text-sm font-normal leading-6 text-black">
                  adwaycreations@gmail.com
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="w-5 h-5 shrink-0 mt-[3px] text-black/60" />
                <span className="text-sm font-normal leading-6 text-black">
                  +918606880634
                </span>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="w-5 h-5 shrink-0 mt-[3px] text-black/60" />
                <span className="text-sm font-normal leading-6 text-black">
                  Adway Building, 23/7, near Vi Office, Kattappana, Kerala
                  685508
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Marquee */}
      <section className="relative overflow-hidden py-8 bg-black border-y border-white/10">
        {/* Fade edges */}
        <div className="absolute left-0 top-0 z-10 h-full w-32 bg-gradient-to-r from-black to-transparent" />
        <div className="absolute right-0 top-0 z-10 h-full w-32 bg-gradient-to-l from-black to-transparent" />

        <div className="flex w-max animate-smooth-marquee">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="flex items-center">
              {[
                "Brand Strategy",
                "Visual Identity",
                "UI/UX Design",
                "Web Development",
                "Creative Campaigns",
                "Digital Experiences",
                "Motion Graphics",
                "Social Media Design",
                "E-Commerce Solutions",
                "SEO Optimization",
              ].map((item, index) => (
                <div key={index} className="flex items-center shrink-0">
                  <span className="px-10 text-2xl md:text-4xl font-semibold leading-none tracking-[0.15em] uppercase text-white/90">
                    {item}
                  </span>

                  <div className="h-2 w-2 rounded-full bg-white/30" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* Watermark */}
      <div className="mt-16 mb-4 text-center">
        <h2 className="text-6xl sm:text-7xl md:text-8xl lg:text-[15rem] xl:text-[20rem] 2xl:text-[25rem] font-black tracking-tighter text-black/10 select-none leading-none">
          ADWAY
        </h2>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <p className="text-sm font-normal text-black/50">
              &copy; {new Date().getFullYear()} Adway. All rights reserved.
            </p>
            <p className="inline-flex items-center gap-2 text-sm font-normal text-black/50">
              created by
              <img src={LogoBlack} alt="Adway Studio" className="h-auto w-12" />
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
