"use client";

import { useState, useEffect } from "react";
import { ChevronDown, Shield, FileText, Mail } from "lucide-react";

const sections = {
  terms: [
    {
      id: "1",
      title: "Acceptance of Terms",
      content: `By accessing or using Yummynepal ("Platform"), you agree to be bound by these Terms and Conditions. If you do not agree, you may not use the Platform. These terms apply to all users including restaurant owners, administrators, and end customers.`,
    },
    {
      id: "2",
      title: "Restaurant Registration & Onboarding",
      content: `Restaurants must provide accurate, complete, and up-to-date information during registration including business name, address, contact details, food license number, and bank/payment details. Yummynepal reserves the right to approve or reject any restaurant registration at its sole discretion. False or misleading information will result in immediate account termination. Each restaurant is entitled to one account only.`,
    },
    {
      id: "3",
      title: "Restaurant Dashboard & Features",
      content: `Upon approval, restaurants gain access to a dedicated dashboard that includes: menu management, QR code generation for digital menus, order management, analytics and reports, and staff account management. Yummynepal grants a non-exclusive, non-transferable license to use these features solely for your registered business. You may not resell, sublicense, or commercially exploit dashboard features.`,
    },
    {
      id: "4",
      title: "QR Code & Digital Menu",
      content: `Restaurants are solely responsible for the accuracy, legality, and quality of menu items, prices, descriptions, and images uploaded to the platform. QR codes generated are tied to your active subscription. If your account is suspended or subscription lapses, QR codes may become inactive. Yummynepal is not liable for customer complaints arising from incorrect menu information.`,
    },
    {
      id: "5",
      title: "Fees, Subscription & Payments",
      content: `Use of the platform may be subject to subscription fees as outlined in your plan. All fees are non-refundable unless stated otherwise. Yummynepal reserves the right to change pricing with 30 days' prior notice. Failure to pay may result in suspension of your account and deactivation of QR codes and menus.`,
    },
    {
      id: "6",
      title: "Content & Intellectual Property",
      content: `You retain ownership of content you upload (menus, images, logos). By uploading, you grant Yummynepal a worldwide, royalty-free license to display and distribute your content on the platform. You must not upload content that is illegal, offensive, defamatory, or infringes third-party rights. Yummynepal's branding, software, and platform design are protected by intellectual property laws and may not be copied or used without permission.`,
    },
    {
      id: "7",
      title: "Prohibited Activities",
      content: `You agree not to: upload false or fraudulent menu information; use the platform for any unlawful purpose; attempt to gain unauthorized access to other accounts; reverse-engineer or copy the platform's software; use automated bots or scrapers; interfere with platform security or stability; harass other users or Yummynepal staff.`,
    },
    {
      id: "8",
      title: "Termination",
      content: `Yummynepal may suspend or terminate your account at any time for violation of these terms, non-payment, or conduct deemed harmful to the platform or its users. You may close your account at any time by contacting support. Upon termination, your data may be retained for legal compliance purposes as outlined in our Privacy Policy.`,
    },
    {
      id: "9",
      title: "Limitation of Liability",
      content: `Yummynepal is a technology platform connecting restaurants and customers. We are not liable for: food quality or safety issues; disputes between restaurants and customers; loss of business due to platform downtime; inaccurate menu information uploaded by restaurants; third-party service failures. Our total liability in any case shall not exceed the fees paid by you in the preceding 3 months.`,
    },
    {
      id: "10",
      title: "Governing Law",
      content: `These Terms are governed by the laws of Nepal. Any disputes shall be subject to the exclusive jurisdiction of the courts of Kathmandu, Nepal. If any provision of these terms is found invalid, the remaining provisions continue in full force.`,
    },
  ],
  privacy: [
    {
      id: "1",
      title: "Information We Collect",
      content: `We collect the following categories of information: (a) Restaurant Information: business name, address, owner name, phone, email, food license, and bank details provided during registration. (b) Usage Data: dashboard activity, menu updates, QR code scans, login times, and IP addresses. (c) Customer Data: if customers interact with your digital menu, we may collect anonymous analytics such as page views and item clicks. (d) Device & Technical Data: browser type, operating system, and device identifiers.`,
    },
    {
      id: "2",
      title: "How We Use Your Information",
      content: `We use collected data to: create and manage your restaurant account; generate and serve digital menus and QR codes; process payments and subscriptions; send service-related communications and updates; improve platform features and performance; comply with legal obligations; detect and prevent fraud or abuse.`,
    },
    {
      id: "3",
      title: "QR Code Scan Data",
      content: `When customers scan a restaurant's QR code, we may collect anonymous metadata including scan count, time of scan, and device type. This data is shared with the restaurant as part of their analytics dashboard. We do not collect personally identifiable information from customers who simply scan a menu QR code without creating an account.`,
    },
    {
      id: "4",
      title: "Data Sharing & Third Parties",
      content: `We do not sell your personal data. We may share data with: payment processors to handle subscriptions; cloud hosting providers for platform infrastructure; analytics services (anonymized data only); legal authorities when required by law. All third-party partners are bound by strict data processing agreements.`,
    },
    {
      id: "5",
      title: "Data Retention",
      content: `We retain your data for as long as your account is active. After account closure, we retain data for up to 2 years for legal and audit purposes, after which it is securely deleted. Menu content and QR code records may be anonymized and retained for analytics purposes.`,
    },
    {
      id: "6",
      title: "Your Rights",
      content: `You have the right to: access the personal data we hold about you; request correction of inaccurate data; request deletion of your data (subject to legal retention requirements); withdraw consent for marketing communications; request a copy of your data in a portable format. To exercise these rights, contact us at privacy@Yummynepal.com.np.`,
    },
    {
      id: "7",
      title: "Cookies & Tracking",
      content: `We use cookies and similar technologies to maintain your session, remember preferences, and analyze platform usage. You can control cookie settings through your browser. Disabling cookies may affect platform functionality. We use no third-party advertising cookies.`,
    },
    {
      id: "8",
      title: "Security",
      content: `We implement industry-standard security measures including HTTPS encryption, secure password hashing, role-based access control, and regular security audits. However, no system is 100% secure. You are responsible for maintaining the confidentiality of your dashboard login credentials.`,
    },
    {
      id: "9",
      title: "Children's Privacy",
      content: `Yummynepal is not directed at children under 13. We do not knowingly collect data from minors. If you believe a minor has provided us data, please contact us and we will promptly delete it.`,
    },
    {
      id: "10",
      title: "Changes to This Policy",
      content: `We may update this Privacy Policy periodically. We will notify registered restaurants via email or dashboard notification at least 14 days before significant changes take effect. Continued use of the platform after changes constitutes acceptance of the updated policy.`,
    },
  ],
};

function LegalPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      <div className="relative overflow-hidden border-b border-primary/5 bg-white">
        <div className="relative max-w-4xl mx-auto px-6 py-16 text-center animate-pulse">
          <div className="w-16 h-16 bg-accent/20 rounded-2xl mx-auto mb-6" />
          <div className="h-8 w-64 bg-primary/10 rounded-full mx-auto mb-4" />
          <div className="h-4 w-96 bg-primary/5 rounded-full mx-auto mb-2" />
          <div className="h-4 w-48 bg-primary/5 rounded-full mx-auto" />
        </div>
      </div>

      {/* Tabs Skeleton */}
      <div className="max-w-4xl mx-auto px-6 pt-10 animate-pulse">
        <div className="flex gap-2 p-1.5 bg-white rounded-xl w-fit border border-primary/5 shadow-sm">
          <div className="w-44 h-10 bg-primary/10 rounded-lg" />
          <div className="w-44 h-10 bg-primary/5 rounded-lg" />
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="max-w-4xl mx-auto px-6 py-10 space-y-4 pb-20 animate-pulse">
        {/* Intro Box */}
        <div className="bg-accent/10 border border-accent/20 rounded-xl p-5 mb-8">
          <div className="h-4 w-full bg-primary/5 rounded mb-2" />
          <div className="h-4 w-3/4 bg-primary/5 rounded" />
        </div>

        {/* Accordion Items */}
        {[1, 2, 3].map((i) => (
          <div key={i} className="border border-primary/5 rounded-xl overflow-hidden bg-white">
            <div className="flex items-center justify-between px-6 py-5">
              <div className="flex items-center gap-4">
                <div className="w-10 h-6 bg-accent/20 rounded-md" />
                <div className="h-5 w-48 bg-primary/10 rounded" />
              </div>
              <div className="w-5 h-5 bg-primary/10 rounded-full" />
            </div>
          </div>
        ))}

        {/* Footer CTA Skeleton */}
        <div className="mt-12 bg-primary rounded-2xl p-8 text-center">
          <div className="h-6 w-48 bg-white/10 rounded mx-auto mb-3" />
          <div className="h-4 w-64 bg-white/10 rounded mx-auto mb-6" />
          <div className="h-12 w-56 bg-secondary/40 rounded-xl mx-auto" />
        </div>
      </div>
    </div>
  );
}

export default function LegalPage() {
  const [activeTab, setActiveTab] = useState<"terms" | "privacy">("terms");
  const [openSection, setOpenSection] = useState<string | null>("1");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simulate a brief loading state to show the beautiful skeleton
    const timer = setTimeout(() => setIsLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);

  const data = sections[activeTab];

  if (isLoading) {
    return <LegalPageSkeleton />;
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-primary font-sans selection:bg-accent/30">
      {/* Header */}
      <div className="relative overflow-hidden border-b border-primary/5 bg-white">
        {/* Decorative background blobs */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-secondary/5 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/4 pointer-events-none" />
        
        <div className="relative max-w-4xl mx-auto px-6 py-16 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent/10 text-accent mb-6">
            {activeTab === "terms" ? <FileText size={32} /> : <Shield size={32} />}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-primary mb-4 tracking-tight">
            {activeTab === "terms" ? "Terms & Conditions" : "Privacy Policy"}
          </h1>
          <p className="text-primary/60 text-base max-w-xl mx-auto mb-4">
            Please read these documents carefully before using our restaurant management platform.
          </p>
          {/* Formatted from the current date, so the server's ICU and the
              browser's can disagree on the string (or the date can roll over
              between the two renders) — the text is presentational. */}
          <p className="text-primary/40 text-sm font-medium" suppressHydrationWarning>
            Last updated: {new Date().toLocaleDateString("en-NP", { year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="max-w-4xl mx-auto px-6 pt-10">
        <div className="flex gap-2 p-1.5 bg-white rounded-xl w-fit border border-primary/5 shadow-sm">
          {(["terms", "privacy"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab); setOpenSection("1"); }}
              className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 flex items-center gap-2 ${
                activeTab === tab
                  ? "bg-primary text-white shadow-md"
                  : "text-primary/60 hover:text-primary hover:bg-primary/5"
              }`}
            >
              {tab === "terms" ? <FileText size={16} /> : <Shield size={16} />}
              {tab === "terms" ? "Terms & Conditions" : "Privacy Policy"}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 py-10 space-y-4 pb-20">
        {/* Intro box */}
        <div className="bg-accent/10 border border-accent/20 rounded-xl p-5 mb-8">
          <p className="text-primary/80 text-sm leading-relaxed font-medium">
            {activeTab === "terms"
              ? "These Terms & Conditions govern your use of Yummynepal as a registered restaurant partner, including access to your dashboard, QR menu generation, and all platform features."
              : "This Privacy Policy explains how Yummynepal collects, uses, and protects information from restaurant partners and their customers across our platform."}
          </p>
        </div>

        {/* Accordion Items */}
        {data.map((section) => {
          const isOpen = openSection === section.id;
          return (
            <div
              key={section.id}
              className={`border rounded-xl overflow-hidden transition-all duration-300 bg-white ${
                isOpen
                  ? "border-accent/40 shadow-lg shadow-accent/5"
                  : "border-primary/5 hover:border-primary/10"
              }`}
            >
              <button
                onClick={() => setOpenSection(isOpen ? null : section.id)}
                className="w-full flex items-center justify-between px-6 py-5 text-left group"
              >
                <div className="flex items-center gap-4">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-md min-w-[2.5rem] text-center transition-colors duration-300 ${
                    isOpen 
                      ? "bg-accent text-primary" 
                      : "bg-primary/5 text-primary/50 group-hover:bg-primary/10"
                  }`}>
                    {section.id.padStart(2, "0")}
                  </span>
                  <span className={`font-semibold text-base transition-colors duration-300 ${
                    isOpen ? "text-primary" : "text-primary/80 group-hover:text-primary"
                  }`}>
                    {section.title}
                  </span>
                </div>
                <ChevronDown
                  size={20}
                  className={`transition-transform duration-300 ${
                    isOpen ? "rotate-180 text-accent" : "text-primary/40 group-hover:text-primary/60"
                  }`}
                />
              </button>

              {isOpen && (
                <div className="px-6 pb-6">
                  <div className="w-full h-px bg-primary/5 mb-5" />
                  <p className="text-primary/70 text-[15px] leading-7">
                    {section.content}
                  </p>
                </div>
              )}
            </div>
          );
        })}

        {/* Footer CTA */}
        <div className="mt-12 bg-primary rounded-2xl p-8 text-center relative overflow-hidden">
          {/* Subtle pattern */}
          <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(circle_at_center,_#FFB703_1px,_transparent_1px)] bg-[size:24px_24px]" />
          
          <div className="relative z-10">
            <h3 className="font-bold text-xl text-white mb-3">Have Questions?</h3>
            <p className="text-white/60 text-sm mb-6 max-w-md mx-auto">
              If you have any questions about our {activeTab === "terms" ? "Terms & Conditions" : "Privacy Policy"}, please contact our legal team.
            </p>
            <a
              href="mailto:legal@Yummynepal.com.np"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-secondary text-white hover:bg-[#c9303c] transition-all duration-300 shadow-lg shadow-secondary/20  hover:-translate-y-0.5"
            >
              <Mail size={16} />
              legal@Yummynepal.com.np
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}