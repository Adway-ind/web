import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { brandLogoWhite as LogoWhite } from "../../config/brandLogo";
import { Button, inputClass, cx } from "../../components/admin/ui";

export default function AdminLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Adway Creations Staff Portal";

    const previousRobots = document
      .querySelector('meta[name="robots"]')
      ?.getAttribute("content");
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.setAttribute("name", "robots");
      document.head.appendChild(robots);
    }
    robots.setAttribute("content", "noindex, nofollow, noarchive");

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", `${window.location.origin}/admin/login`);

    return () => {
      if (previousRobots) {
        robots.setAttribute("content", previousRobots);
      }
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/admin");
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen bg-black text-white">
      {/* Brand panel (desktop) */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden border-r border-white/[0.06] p-12 lg:flex">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:56px_56px]" />
        <div className="relative flex items-center gap-2">
          <img src={LogoWhite} alt="Adway" className="h-auto w-[110px]" />
          <span className="rounded-md border border-white/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/45">
            Admin
          </span>
        </div>
        <div className="relative">
          <img src={LogoWhite} alt="" aria-hidden="true" className="h-auto w-full max-w-xl opacity-[0.07]" />
          <p className="mt-8 max-w-md text-3xl font-semibold leading-tight tracking-tight">
            Everything behind the Adway website, in one place.
          </p>
          <p className="mt-3 max-w-md text-sm text-white/45">
            Applications, enquiries, portfolio, blog and clients.
          </p>
        </div>
        <p className="relative text-xs text-white/30">© {new Date().getFullYear()} Adway Creations</p>
      </div>

      {/* Form */}
      <div className="flex flex-1 items-center justify-center px-4 py-12 lg:max-w-xl">
        <div className="admin-pop-in w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <img src={LogoWhite} alt="Adway" className="h-auto w-[110px]" />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">Staff sign in</h1>
          <p className="mt-1 text-sm text-white/45">
            Private dashboard for authorized Adway team members.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {error && (
              <div role="alert" className="admin-pop-in flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-white/60">Email</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@adway.agency"
                  required
                  autoComplete="email"
                  className={cx(inputClass, "h-12 pl-10")}
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-white/60">Password</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className={cx(inputClass, "h-12 pl-10 pr-11")}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/35 transition-colors hover:text-white"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-xs leading-5 text-white/45">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-white/40" />
            This sign-in page belongs to Adway Creations. Only enter your details on the official Adway domain.
          </div>

          <a href="/" className="mt-8 inline-flex items-center gap-1.5 text-sm text-white/40 transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Back to website
          </a>
        </div>
      </div>
    </div>
  );
}
