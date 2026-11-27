import { useCallback, useEffect, useRef, useState } from "react";
import {
  MessageCircle,
  X,
  Send,
  ArrowLeft,
  RotateCcw,
  Check,
  Loader2,
  ArrowUpRight,
} from "lucide-react";
import { API } from "../config/api";

/*
  Adway chat assistant
  Guided enquiry: service → project type → budget → timeline → next step →
  contact details → saved to /api/chat-enquiries (shows in Admin → Chat Enquiries).
  Visitors can also type a question at any time; it's answered by /api/chatbot
  and the guided step carries on afterwards.
*/

const SERVICES = [
  "Website Development",
  "Branding & Logo Design",
  "Social Media Marketing",
  "SEO Services",
  "Video Production",
];

const PROJECT_TYPES = {
  "Website Development": ["Business Website", "E-commerce Store", "Portfolio Website", "Landing Page"],
  "Branding & Logo Design": ["Logo Design", "Brand Identity", "Rebrand / Refresh", "Packaging Design"],
  "Social Media Marketing": ["Content Creation", "Advertising Campaign", "Channel Management", "Influencer Marketing"],
  "SEO Services": ["Local SEO", "Technical SEO", "Content SEO", "SEO Audit"],
  "Video Production": ["Explainer Video", "Social Media Video", "Brand Film", "Product Video"],
};

const BUDGETS = ["Under ₹25k", "₹25k – ₹75k", "₹75k – ₹2 lakh", "₹2 lakh +", "Not sure yet"];
const TIMELINES = ["Immediately", "Within 1 month", "Within 3 months", "Just exploring"];
const NEXT_STEPS = ["Book a free consultation", "Request a proposal", "Talk to an expert"];

const STEPS = ["service", "projectType", "budget", "timeline", "nextStep", "contact", "done"];
const GUIDED_STEPS = 6; // service … contact

const QUESTIONS = {
  service: "What can we help you with?",
  projectType: (a) => `Great choice. What kind of ${a.service?.toLowerCase() || "project"} do you need?`,
  budget: "Roughly what budget do you have in mind?",
  timeline: "How soon would you like to start?",
  nextStep: "How would you like to continue with our team?",
  contact: "Almost done — where can our team reach you?",
};

const optionsFor = (step, answers) => {
  if (step === "service") return SERVICES;
  if (step === "projectType") return PROJECT_TYPES[answers.service] || ["Small project", "Medium project", "Large project"];
  if (step === "budget") return BUDGETS;
  if (step === "timeline") return TIMELINES;
  if (step === "nextStep") return NEXT_STEPS;
  return [];
};

const questionText = (step, answers) => {
  const q = QUESTIONS[step];
  return typeof q === "function" ? q(answers) : q;
};

const STORE_KEY = "adway-chat-v2";
const SEEN_KEY = "adway-chat-seen";

const greeting = () => ({
  id: 1,
  role: "bot",
  text: "Hi 👋 I'm the Adway assistant. Tell me a little about your project and our team will get back to you — it takes under a minute.",
});

const freshState = () => ({
  messages: [greeting(), { id: 2, role: "bot", text: QUESTIONS.service }],
  step: "service",
  answers: {},
  history: [],
});

const readStore = () => {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.messages?.length && STEPS.includes(parsed.step)) return { ...parsed, history: [] };
    }
  } catch {
    /* start fresh */
  }
  return freshState();
};

const readSeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};

const EMPTY_CONTACT = { name: "", business: "", email: "", phone: "", requirements: "" };

let msgId = 100;
const nextId = () => ++msgId;

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [seen, setSeen] = useState(readSeen);
  const [chat, setChat] = useState(readStore);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const [contact, setContact] = useState(EMPTY_CONTACT);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const launcherRef = useRef(null);

  const { messages, step, answers } = chat;

  // Persist the conversation for this browser tab (contact details are not stored).
  useEffect(() => {
    try {
      const { messages: m, step: s, answers: a } = chat;
      sessionStorage.setItem(STORE_KEY, JSON.stringify({ messages: m, step: s, answers: a }));
    } catch {
      /* not persisted */
    }
  }, [chat]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, typing, step, submitError]);

  const open = () => {
    setIsOpen(true);
    if (!seen) {
      setSeen(true);
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* fine */
      }
    }
  };

  const close = useCallback(() => {
    setIsOpen(false);
    launcherRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => inputRef.current?.focus(), 250);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [isOpen, close]);

  const botSay = (text, delay = 450) =>
    new Promise((resolve) => {
      setTyping(true);
      setTimeout(() => {
        setTyping(false);
        setChat((c) => ({ ...c, messages: [...c.messages, { id: nextId(), role: "bot", text }] }));
        resolve();
      }, delay);
    });

  /* Answer the current guided step */
  const answer = async (value) => {
    if (typing) return;
    const idx = STEPS.indexOf(step);
    const nextStep = STEPS[idx + 1];
    const nextAnswers = { ...answers, [step]: value };
    setChat((c) => ({
      history: [...c.history, { messages: c.messages, step: c.step, answers: c.answers }],
      messages: [...c.messages, { id: nextId(), role: "user", text: value }],
      step: nextStep,
      answers: nextAnswers,
    }));
    await botSay(questionText(nextStep, nextAnswers));
  };

  const goBack = () => {
    setChat((c) => {
      if (!c.history.length) return c;
      const prev = c.history[c.history.length - 1];
      return { ...prev, history: c.history.slice(0, -1) };
    });
    setSubmitError("");
  };

  const restart = () => {
    setChat(freshState());
    setContact(EMPTY_CONTACT);
    setErrors({});
    setSubmitError("");
    setInput("");
  };

  /* Free-text: either picks an option or asks the assistant a question */
  const sendText = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || typing) return;
    setInput("");

    const match = optionsFor(step, answers).find((o) => o.toLowerCase() === text.toLowerCase());
    if (match) {
      answer(match);
      return;
    }

    const apiHistory = messages
      .slice(-8)
      .map((m) => ({ role: m.role === "bot" ? "assistant" : "user", content: m.text }));
    setChat((c) => ({ ...c, messages: [...c.messages, { id: nextId(), role: "user", text }] }));
    setTyping(true);
    let reply;
    try {
      const res = await fetch(`${API}/api/chatbot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: apiHistory }),
      });
      const data = await res.json().catch(() => ({}));
      reply = res.ok && data.reply ? data.reply : null;
    } catch {
      reply = null;
    }
    // Buttons are rendered by the widget, so drop any "[Option]" lines from the reply.
    reply = (reply || "Sorry, I couldn't answer that right now. Our team can help — just finish the quick steps below.")
      .replace(/^\s*\[[^\]]+\]\s*$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    setTyping(false);
    setChat((c) => ({ ...c, messages: [...c.messages, { id: nextId(), role: "bot", text: reply }] }));
    if (step !== "done") {
      await botSay(step === "contact" ? "Whenever you're ready, fill in your details below." : `Back to your enquiry — ${questionText(step, answers).charAt(0).toLowerCase()}${questionText(step, answers).slice(1)}`, 600);
    }
  };

  /* Contact form */
  const validate = () => {
    const next = {};
    if (!contact.name.trim()) next.name = "Please enter your name";
    if (!/^\S+@\S+\.\S+$/.test(contact.email.trim())) next.email = "Enter a valid email";
    if (contact.phone.replace(/\D/g, "").length < 7) next.phone = "Enter a valid phone number";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitContact = async (e) => {
    e.preventDefault();
    if (submitting || !validate()) return;
    setSubmitting(true);
    setSubmitError("");

    const requirements = [contact.requirements.trim(), answers.nextStep && `Preferred next step: ${answers.nextStep}`]
      .filter(Boolean)
      .join("\n\n");

    try {
      const res = await fetch(`${API}/api/chat-enquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service: answers.service,
          projectType: answers.projectType,
          budget: answers.budget,
          timeline: answers.timeline,
          contact: {
            name: contact.name.trim(),
            business: contact.business.trim(),
            email: contact.email.trim(),
            phone: contact.phone.trim(),
            requirements,
          },
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't send your enquiry");
      }
      const firstName = contact.name.trim().split(/\s+/)[0];
      setChat((c) => ({
        history: [],
        answers: { ...c.answers, name: contact.name.trim() },
        step: "done",
        messages: [
          ...c.messages,
          { id: nextId(), role: "user", text: `${contact.name.trim()} · ${contact.email.trim()} · ${contact.phone.trim()}` },
          { id: nextId(), role: "bot", kind: "success", text: `Thanks, ${firstName}! Your enquiry is with our team. We'll get back to you within one working day.` },
        ],
      }));
      setContact(EMPTY_CONTACT);
    } catch (err) {
      setSubmitError(
        err.message === "Failed to fetch"
          ? "You seem to be offline. Check your connection and try again."
          : `${err.message}. Please try again, or call us using the phone button.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const options = typing ? [] : optionsFor(step, answers);
  const stepIndex = Math.min(STEPS.indexOf(step), GUIDED_STEPS);
  const progress = step === "done" ? 100 : Math.round((stepIndex / GUIDED_STEPS) * 100);
  const canGoBack = chat.history.length > 0 && step !== "done" && !typing;

  const field = (name, props) => (
    <div>
      <input
        {...props}
        value={contact[name]}
        onChange={(e) => {
          setContact((c) => ({ ...c, [name]: e.target.value }));
          if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
        }}
        aria-invalid={!!errors[name]}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-black/35 outline-none transition-colors focus:border-black ${errors[name] ? "border-rose-400" : "border-black/12"}`}
      />
      {errors[name] && <p className="mt-1 text-[11px] text-rose-600">{errors[name]}</p>}
    </div>
  );

  return (
    <>
      {/* Panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-label="Adway chat assistant"
        className={`fixed z-[9999] origin-bottom-right transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]
          inset-0 sm:inset-auto sm:bottom-28 sm:right-6 sm:w-[390px]
          ${isOpen ? "pointer-events-auto opacity-100 translate-y-0 sm:scale-100" : "pointer-events-none opacity-0 translate-y-6 sm:scale-95"}`}
      >
        <div className="flex h-full flex-col overflow-hidden bg-white text-black shadow-2xl shadow-black/30 sm:h-[600px] sm:max-h-[calc(100vh-9rem)] sm:rounded-3xl sm:border sm:border-black/10">
          {/* Header */}
          <div className="relative bg-black px-4 pb-4 pt-4 text-white sm:px-5">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[17px] font-bold text-black">a</div>
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-black bg-emerald-400" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-tight">Adway Assistant</p>
                <p className="text-[11px] text-white/55">Usually replies within a working day</p>
              </div>
              <button
                type="button"
                onClick={restart}
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Start over"
                title="Start over"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={close}
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Close chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* Progress */}
            <div className="mt-4 h-[3px] overflow-hidden rounded-full bg-white/15" aria-hidden="true">
              <div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-[#f6f6f4] px-4 py-5" aria-live="polite" data-lenis-prevent>
            {messages.map((m) =>
              m.kind === "success" ? (
                <div key={m.id} className="chat-msg-in rounded-2xl border border-black/10 bg-white p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black">
                      <Check className="h-4 w-4 text-white" />
                    </span>
                    <p className="text-sm font-semibold">Enquiry sent</p>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-black/70">{m.text}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-black/[0.03] p-3 text-xs">
                    {[
                      ["Service", answers.service],
                      ["Project", answers.projectType],
                      ["Budget", answers.budget],
                      ["Timeline", answers.timeline],
                    ].map(([k, v]) => (
                      <div key={k} className="min-w-0">
                        <dt className="text-black/45">{k}</dt>
                        <dd className="truncate font-medium">{v || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                <div key={m.id} className={`chat-msg-in flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      m.role === "user" ? "rounded-br-md bg-black text-white" : "rounded-bl-md bg-white text-black shadow-sm shadow-black/[0.04]"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ),
            )}

            {typing && (
              <div className="chat-msg-in flex justify-start" aria-label="Assistant is typing">
                <div className="flex gap-1 rounded-2xl rounded-bl-md bg-white px-4 py-3.5 shadow-sm shadow-black/[0.04]">
                  {[0, 150, 300].map((d) => (
                    <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-black/40" style={{ animationDelay: `${d}ms` }} />
                  ))}
                </div>
              </div>
            )}

            {/* Guided options */}
            {options.length > 0 && (
              <div className="chat-msg-in flex flex-wrap gap-2 pt-1">
                {options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => answer(o)}
                    className="rounded-full border border-black/15 bg-white px-3.5 py-2 text-xs font-medium text-black transition-all hover:-translate-y-0.5 hover:border-black hover:bg-black hover:text-white active:scale-95"
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}

            {/* Contact form */}
            {step === "contact" && !typing && (
              <form onSubmit={submitContact} noValidate className="chat-msg-in space-y-2.5 rounded-2xl border border-black/10 bg-white p-3.5">
                {field("name", { placeholder: "Your name *", autoComplete: "name" })}
                {field("business", { placeholder: "Business name (optional)", autoComplete: "organization" })}
                <div className="grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2 sm:grid-cols-1">
                  {field("email", { type: "email", placeholder: "Email *", autoComplete: "email", inputMode: "email" })}
                  {field("phone", { type: "tel", placeholder: "Phone / WhatsApp *", autoComplete: "tel", inputMode: "tel" })}
                </div>
                <textarea
                  value={contact.requirements}
                  onChange={(e) => setContact((c) => ({ ...c, requirements: e.target.value }))}
                  placeholder="Anything else we should know? (optional)"
                  rows={2}
                  className="w-full resize-none rounded-xl border border-black/12 bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-black/35 outline-none focus:border-black"
                />
                {submitError && (
                  <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {submitError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-sm font-semibold text-white transition hover:bg-black/85 disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {submitting ? "Sending…" : "Send enquiry"}
                </button>
                <p className="text-center text-[10px] text-black/40">We only use your details to reply to this enquiry.</p>
              </form>
            )}

            {/* Done */}
            {step === "done" && !typing && (
              <div className="chat-msg-in flex flex-wrap gap-2 pt-1">
                <a
                  href="/portfolio"
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 py-2 text-xs font-medium text-black transition-colors hover:border-black hover:bg-black hover:text-white"
                >
                  See our work <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={restart}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 py-2 text-xs font-medium text-black transition-colors hover:border-black hover:bg-black hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> New enquiry
                </button>
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="border-t border-black/[0.08] bg-white px-3 py-3">
            {canGoBack && (
              <button
                type="button"
                onClick={goBack}
                className="mb-2 ml-1 inline-flex items-center gap-1 text-[11px] font-medium text-black/45 transition-colors hover:text-black"
              >
                <ArrowLeft className="h-3 w-3" /> Change last answer
              </button>
            )}
            <form onSubmit={sendText} className="flex items-center gap-2">
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={step === "done" ? "Ask us anything…" : "Type a question or pick an option…"}
                className="h-11 flex-1 rounded-full border border-black/10 bg-[#f6f6f4] px-4 text-sm text-black placeholder:text-black/40 outline-none transition-colors focus:border-black focus:bg-white"
                aria-label="Message"
                maxLength={500}
              />
              <button
                type="submit"
                disabled={!input.trim() || typing}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black text-white transition-all hover:bg-black/85 active:scale-95 disabled:bg-black/15"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Launcher */}
      <div className={`fixed bottom-20 right-4 z-[30] sm:bottom-10 sm:right-10 ${isOpen ? "max-sm:hidden" : ""}`}>
        {!seen && !isOpen && (
          <span className="chat-msg-in pointer-events-none absolute bottom-full right-0 mb-3 hidden whitespace-nowrap rounded-2xl rounded-br-md bg-white px-3.5 py-2 text-xs font-medium text-black shadow-xl shadow-black/20 sm:block">
            Planning a project? Let's talk 👋
          </span>
        )}
        <button
          ref={launcherRef}
          type="button"
          onClick={() => (isOpen ? close() : open())}
          aria-label={isOpen ? "Close chat" : "Open chat"}
          aria-expanded={isOpen}
          className="group relative flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black text-white shadow-xl shadow-black/40 transition-all duration-300 hover:scale-105 active:scale-95"
        >
          {!isOpen && !seen && (
            <>
              <span className="chat-ping absolute inset-0 rounded-full border border-white/40" />
              <span className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full border-2 border-black bg-white" />
            </>
          )}
          <span className={`transition-transform duration-300 ${isOpen ? "rotate-90" : ""}`}>
            {isOpen ? <X className="h-6 w-6" strokeWidth={2.25} /> : <MessageCircle className="h-6 w-6" />}
          </span>
        </button>
      </div>
    </>
  );
}
