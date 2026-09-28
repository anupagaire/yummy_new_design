"use client";

import { Mail, PhoneCall, MapPin, Clock, Send, CheckCircle2, ArrowRight } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { getCaptchaToken, clearCaptchaSession } from "@/lib/captcha"; 
import CaptchaField from "@/components/captcha/CaptchaField";
import { getErrorMessage } from '@/lib/errors';
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface ContactForm {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

const INITIAL_FORM: ContactForm = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
};

const Contact = () => {
  const [form, setForm] = useState<ContactForm>(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    // Validate BEFORE flipping the loading state: a bare `return` after
    // `setLoading(true)` used to leave the submit button spinning forever,
    // because the reset lives in the try/finally below.
const phoneDigits = form.phone.replace(/\D/g, ''); // strip non-digits
  // After +977 prefix, expect 10 digits (e.g. 9800000000)
  if (phoneDigits.length !== 13) { // 977 + 10 = 13
    setError('Please enter a valid 10-digit phone number (e.g. 9800000000).');
    return;
  }
    setLoading(true);
    const submitForm = async (captchaToken: string) => {
      const res = await fetch(`${BASE_URL}/api/v1/contact/`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-Captcha-Token": captchaToken 
        },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone.trim() || undefined,
          subject: form.subject,
          message: form.message,
        }),
      });

      if (res.status === 403) {
        clearCaptchaSession(); // Token expired, clear cache
        throw new Error("Captcha expired");
      }

  if (!res.ok) {
  const data = await res.json().catch(() => ({}));
  // Prefer field-level errors over generic message
  const detailed = getErrorMessage(data);
  const fallback = data?.message || 'Something went wrong. Please try again.';
  throw new Error(detailed || fallback);
}
    };

    try {
      // 1. Get token (uses cache if available)
      const captchaToken = await getCaptchaToken("contact");
      await submitForm(captchaToken);
      
      setSuccess(true);
      setForm(INITIAL_FORM);
    } 
    catch (err: unknown) {
  // 2. If 403 (Captcha expired), retry once with a fresh token
  const errorMessage = getErrorMessage(err);
  if (errorMessage === "Captcha expired" || errorMessage.includes("expired")) {
    try {
      const freshToken = await getCaptchaToken("contact");
      await submitForm(freshToken);
      setSuccess(true);
      setForm(INITIAL_FORM);
    } catch (retryErr: unknown) {
      setError(getErrorMessage(retryErr) || "An unexpected error occurred.");
    }
  } else {
    setError(getErrorMessage(err) || "An unexpected error occurred.");
  }
}finally {
      setLoading(false);
    }
  };

  const infoCards = [
    { icon: Clock, label: "Hours", value: "Sun – Fri", sub: "10:00 AM – 6:00 PM" },
    { icon: PhoneCall, label: "Phone", value: "+977 9747957999", sub: "Call anytime" },
    { icon: Mail, label: "Email", value: "support@yummynepal.com", sub: "Reply within 24h" },
    { icon: MapPin, label: "Location", value: "Kathmandu, Nepal", sub: "Nationwide service" },
  ];

  return (
    <>
      <style>{`
        :root {
          --cream: #FAF6F1;
          --cream-dark: #F2EAE0;
          --text: #2C1810;
          --text-muted: #8A6A58;
          --white: #FFFFFF;
          --border: #E8D5C4;
          --success: #2D6A4F;
        }

        .contact-page {
          min-height: 100vh;
          background: var(--cream);
          font-family: 'Inter', system-ui, sans-serif;
        }

       .hero {
  position: relative;
  height: 40vh;
  min-height: 280px;
  overflow: hidden;
}
        .hero-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 40%;
          filter: brightness(0.55) saturate(0.85);
        }
        
       .hero-content {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding-bottom: 40px;
  text-align: center;
  padding-left: 1rem;
  padding-right: 1rem;
}
        
       .hero-title {
  font-size: clamp(1.8rem, 4vw, 3.6rem);
  font-weight: 800;
  color: #fff;
  line-height: 1.1;
  letter-spacing: -0.02em;
  margin-bottom: 10px;
}
        .hero-title span {
          color: var(--accent);
        }
        .hero-sub {
  font-size: 0.875rem;
  max-width: 480px;
  line-height: 1.6;
}

       .info-strip {
  max-width: 1200px;
  margin: -28px auto 0;
  padding: 0 1rem;
  position: relative;
  z-index: 10;
}
        .info-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
        @media (max-width: 900px) { .info-grid { grid-template-columns: repeat(1, 1fr); } }
        @media (max-width: 480px) { .info-grid { grid-template-columns: 1fr 1fr; gap: 8px; } }

        .info-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px 12px;
  box-shadow: 0 4px 24px rgba(92,45,10,0.08);
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: transform 0.2s, box-shadow 0.2s;
}
        .info-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 32px rgba(92,45,10,0.13);
        }
        .info-card-icon {
  width: 28px;
  height: 28px;
  background: var(--accent);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary);
  margin-bottom: 2px;
}
        .info-card-label {
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--text-muted);
        }
       .info-card-value {
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.3;
}
        .info-card-sub {
  font-size: 9px;
  color: var(--text-muted);
}

        .main-section {
  max-width: 1200px;
  margin: 0 auto;
  padding: 32px 1rem 60px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: start;
}
        @media (max-width: 900px) { .main-section { grid-template-columns: 1fr; } }

       
        .form-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 24px 20px;
  box-shadow: 0 8px 40px rgba(92,45,10,0.08);
}
        @media (max-width: 600px) { .form-card { padding: 28px 20px; } }

   .form-header {
  margin-bottom: 20px;
}
        .form-eyebrow {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.25em;
          text-transform: uppercase;
          color: var(--accent);
          margin-bottom: 8px;
        }
   .form-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--text);
  letter-spacing: -0.02em;
  line-height: 1.2;
  margin-bottom: 6px;
}
        .form-sub {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.6;
}

       .form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 10px;
}
        @media (max-width: 520px) { .form-row { grid-template-columns: 1fr; } }

        .field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .field.full { margin-bottom: 14px; }

        .field label {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--text-muted);
        }
        .field label span {
          color: var(--accent);
        }

        .field-wrap {
          position: relative;
        }
        .field input,
.field textarea {
  width: 100%;
  padding: 10px 12px;
  font-size: 13px;
  border: 1.5px solid var(--border);
  border-radius: 10px;
  background: var(--cream);
  color: var(--text);
  outline: none;
  transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
  box-sizing: border-box;
  font-family: inherit;
}

        .field input::placeholder,
        .field textarea::placeholder {
          color: #C4AB9A;
        }
        .field input:focus,
        .field textarea:focus {
          border-color: var(--primary);
          background: var(--white);
          box-shadow: 0 0 0 3px rgba(139,58,15,0.1);
        }
        .field textarea {
          resize: none;
          line-height: 1.6;
        }

        .recaptcha-note {
          font-size: 11px;
          color: #b09080;
          margin-bottom: 12px;
          line-height: 1.5;
        }
        .recaptcha-note a {
          color: var(--text-muted);
          text-decoration: underline;
          text-underline-offset: 2px;
        }

       

        .submit-btn {
  width: 100%;
  padding: 12px 20px;
  background: var(--primary);
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: background 0.2s, transform 0.15s, box-shadow 0.2s;
  box-shadow: 0 4px 16px rgba(139,58,15,0.3);
}
        .submit-btn:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 8px 24px rgba(139,58,15,0.35);
        }
        .submit-btn:active:not(:disabled) {
          transform: translateY(0);
        }
        .submit-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        /* loading dots */
        .dots::after {
          content: '';
          animation: dots 1.2s steps(3, end) infinite;
        }
        @keyframes dots {
          0%   { content: ''; }
          33%  { content: '.'; }
          66%  { content: '..'; }
          100% { content: '...'; }
        }

        /* ── SUCCESS ── */
        .success-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 48px 24px;
          gap: 16px;
        }
        .success-icon {
          width: 64px;
          height: 64px;
          background: #EAF5EE;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--success);
        }
        .success-title {
          font-size: 1.3rem;
          font-weight: 800;
          color: var(--text);
        }
        .success-sub {
          font-size: 14px;
          color: var(--text-muted);
          max-width: 280px;
          line-height: 1.6;
        }
        .success-btn {
          margin-top: 8px;
          padding: 11px 24px;
          background: transparent;
          color: var(--primary);
          border: 1.5px solid var(--primary);
          border-radius: 10px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          transition: background 0.2s, color 0.2s;
        }
        .success-btn:hover {
          background: var(--primary);
          color: #fff;
        }

        /* ── RIGHT COLUMN ── */
        .right-col {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

       .img-card {
  position: relative;
  border-radius: 20px;
  overflow: hidden;
  height: 300px;
  box-shadow: 0 8px 40px rgba(92,45,10,0.12);
}
       

     .cta-card {
  background: var(--secondary);
  border-radius: 16px;
  padding: 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  box-shadow: 0 8px 32px rgba(92,45,10,0.2);
}
        
       
      .cta-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: 8px 14px;
  border-radius: 10px;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  font-size: 12px;
  transition: background 0.2s, transform 0.15s;
}
        .cta-btn:hover {
          transform: translateY(-1px);
        }

        /* quick stat strip inside right col */
        .stat-strip {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
       .stat-item {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px 10px;
  text-align: center;
}
        .stat-number {
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--primary);
  line-height: 1;
  margin-bottom: 2px;
}
        .stat-label {
  font-size: 9px;
  color: var(--text-muted);
  line-height: 1.3;
}
      `}</style>

      <div className="contact-page">
        {/* ── HERO ── */}
        <section className="hero">
          <Image
           src="/food11.jpg" className="hero-img"
            width={200}
            height={200}
           alt="Contact" />
          <div className="hero-content">
            <p className=" text-accent ">We&apos;d love to hear from you</p>
            <h1 className="hero-title">Get in <span>Touch</span></h1>
            <p className="hero-sub text-white">
              Whether you&apos;re a venue owner ready to go digital or a customer who needs help — we&apos;re here.
            </p>
          </div>
        </section>

        {/* ── INFO STRIP ── */}
        <div className="info-strip">
          <div className="info-grid">
            {infoCards.map(({ icon: Icon, label, value, sub }) => (
              <div className="info-card" key={label}>
                <div className="info-card-icon">
                  <Icon size={16} />
                </div>
                <div className="info-card-label">{label}</div>
                <div className="info-card-value">{value}</div>
                <div className="info-card-sub">{sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── MAIN ── */}
        <div className="main-section">

          {/* FORM */}
          <div className="form-card">
            {success ? (
              <div className="success-state">
                <div className="success-icon">
                  <CheckCircle2 size={28} />
                </div>
                <div className="success-title">Message sent!</div>
                <p className="success-sub">
                  Thanks for reaching out. We&apos;ll get back to you within 24 hours.
                </p>
                <button className="success-btn" onClick={() => setSuccess(false)}>
                  Send another message
                </button>
              </div>
            ) : (
              <>
                <div className="form-header">
                  <p className="form-eyebrow">Contact form</p>
                  <h2 className="form-title">Send us a message</h2>
                  <p className="form-sub">
                    Have a suggestion, question, or want to partner? We read every message.
                  </p>
                </div>

                <form onSubmit={handleSubmit}>
                  <div className="form-row">
                    <div className="field">
                      <label>Full name <span>*</span></label>
                      <input name="name" value={form.name} onChange={handleChange}
                        placeholder="Your name" required />
                    </div>
                    <div className="field">
                      <label>Email <span>*</span></label>
                      <input name="email" type="email" value={form.email} onChange={handleChange}
                        placeholder="you@email.com" required />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="field">
<label>Phone <span>*</span></label>
                     <input
  name="phone"
  value={form.phone}
  required
  pattern="^\+977\s?9[678]\d{8}$"
  title="Enter a valid Nepal number: +977 98XXXXXXXX"
  onKeyDown={(e) => {
    // Allow control keys (backspace, delete, arrows, tab)
    const allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'];
    if (allowed.includes(e.key)) return;
    // Block non-digit except space after +977
    const isDigit = /^\d$/.test(e.key);
    const isSpace = e.key === ' ';
    if (!isDigit && !isSpace) e.preventDefault();
  }}
  onChange={(e) => {
    let val = e.target.value;
    // Ensure prefix always present
    if (!val.startsWith('+977')) val = '+977 ' + val.replace(/^\+?9?7?7?\s?/, '');
    // Cap total length: "+977 " + 10 digits = 15 chars
    if (val.length > 15) val = val.slice(0, 15);
    setForm((prev) => ({ ...prev, phone: val }));
  }}
  onFocus={() => {
    if (!form.phone) setForm((prev) => ({ ...prev, phone: '+977 ' }));
  }}
  placeholder="+977 98XXXXXXXX"
/>
                    </div>
                    <div className="field">
                      <label>Subject <span>*</span></label>
                      <input name="subject" value={form.subject} onChange={handleChange}
                        placeholder="What's this about?" required />
                    </div>
                  </div>

                  <div className="field full">
                    <label>Message <span>*</span></label>
                    <textarea name="message" value={form.message} onChange={handleChange}
                      placeholder="Tell us how we can help, share feedback, or ask anything…"
                      required rows={5} />
                  </div>

                  <p className="recaptcha-note">
                    Protected by reCAPTCHA —{" "}
                    <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>{" "}
                    &amp;{" "}
                    <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer">Terms</a> apply.
                  </p>

            {error && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{error}</p>
        <button 
          onClick={() => setError(null)}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}

                  {/* Visible widget — solved before sending, not raced against
                      a hidden one. */}
                  <div className="mb-3">
                    <CaptchaField action="contact" />
                  </div>

                  <button type="submit" className="submit-btn" disabled={loading}>
                    {loading ? (
                      <span className="dots text-white bg-secondary">Sending</span>
                    ) : (
                      <>
                        <Send size={15} />
                        Send message
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </div>

         
          <div className="right-col">
            <div className="img-card">
<Image
  src="/abc_phone.png"
  fill
  alt="Restaurant"
  sizes="100vw"
  className="object-cover"
  priority
/>           
            </div>

            <div className="stat-strip">
              {[
                { number: "500+", label: "Restaurants" },
                { number: "24h", label: "Response time" },
                { number: "4.9★", label: "Partner rating" },
              ].map(({ number, label }) => (
                <div className="stat-item" key={label}>
                  <div className="stat-number">{number}</div>
                  <div className="stat-label">{label}</div>
                </div>
              ))}
            </div>

            <div className="cta-card">
              <div >
          <h4 className="text-white font-bold text-sm">Register your restaurant</h4>
<p className="text-xs text-white">Set up your digital menu in minutes. No technical skills needed.</p>
              </div>
              <a href="/register" className=" bg-secondary text-white cta-btn">
                Get started <ArrowRight size={14} />
              </a>
            </div>
          </div>

        </div>
      </div>
    </>
  );
};

export default Contact;