'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, MessageCircle, Phone, Mail, ExternalLink } from 'lucide-react';
import Link from 'next/link';

interface FAQItem {
  question: string;
  answer: string | React.ReactNode;
  category: 'restaurant' | 'customer' | 'general' | 'technical';
}

export default function FAQPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const faqs: FAQItem[] = [
    // General
    {
      category: 'general',
      question: 'What is YummyNepal?',
      answer: 'YummyNepal is a comprehensive digital ordering platform that helps restaurants, hotels, and cafes create QR-based digital menus. Customers can scan QR codes at their table to view the menu, place orders, and pay — all without needing to download an app.',
    },
    {
      category: 'general',
      question: 'How does YummyNepal work?',
      answer: (
        <div className="space-y-2">
          <p><strong>For Restaurants:</strong></p>
          <ol className="list-decimal list-inside space-y-1 text-gray-700 ml-2">
            <li>Register your venue on YummyNepal</li>
            <li>Create your digital menu with items, prices, and descriptions</li>
            <li>Generate QR codes for each table or room</li>
            <li>Print and place QR codes on tables</li>
            <li>Receive orders directly in your dashboard</li>
          </ol>
          <p className="mt-3"><strong>For Customers:</strong></p>
          <ol className="list-decimal list-inside space-y-1 text-gray-700 ml-2">
            <li>Scan the QR code at your table</li>
            <li>Browse the menu and select your items</li>
            <li>Add to cart and submit your order</li>
            <li>Track your order status in real-time</li>
          </ol>
        </div>
      ),
    },
    {
      category: 'general',
      question: 'Is YummyNepal free to use?',
      answer: 'YummyNepal offers a free trial for 1 month with no credit card required. After the trial, you can choose from flexible pricing plans that suit your business size and needs. All plans include QR menu, online orders, and customer dashboard.',
    },

    // Restaurant
    {
      category: 'restaurant',
      question: 'How do I create my digital menu?',
      answer: 'Simply log in to your restaurant dashboard, click "Add New Item" and fill in the details — name, description, price, category, and upload a photo. You can also scan your existing paper menu using our OCR feature to add items in bulk.',
    },
    {
      category: 'restaurant',
      question: 'Can I manage multiple branches?',
      answer: 'Yes! On our Premium and Enterprise plans, you can manage multiple branches from a single dashboard. Each branch has its own tables, QR codes, orders, and menu items. You can also control which menu items are available at each branch.',
    },
    {
      category: 'restaurant',
      question: 'How do I generate QR codes for my tables?',
      answer: 'In your dashboard, go to the "QR Menu Codes" section. You can choose between two modes: a single QR for the whole restaurant, or separate QR codes for each table/room. Add your table numbers or room numbers, and generate QR codes instantly. Download and print them to place on your tables.',
    },
    {
      category: 'restaurant',
      question: 'Can customers pay online?',
      answer: 'Currently, we support cash on delivery. Customers pay when they receive their order. We\'re working on integrating online payment gateways for future releases.',
    },
    {
      category: 'restaurant',
      question: 'How do I track orders?',
      answer: 'All orders appear in your restaurant dashboard in real-time. You\'ll receive notifications when a new order is placed. You can update order status (e.g., "Preparing", "Ready", "Served") to keep customers informed.',
    },
    {
      category: 'restaurant',
      question: 'Can I customize my menu for different branches?',
      answer: 'Yes! Each branch can have its own menu items, pricing, and availability. You can also control which items are available at specific branches using the "Branch Availability" feature.',
    },

    // Customer
    {
      category: 'customer',
      question: 'How do I place an order?',
      answer: 'Simply scan the QR code at your table using your phone\'s camera. You\'ll be taken to the restaurant\'s digital menu. Browse the menu, add items to your cart, fill in your table/room number, and submit your order. The restaurant will prepare and serve your order.',
    },
    {
      category: 'customer',
      question: 'Do I need to download an app?',
      answer: 'No! YummyNepal works entirely in your web browser. Just scan the QR code with your phone\'s camera and you\'re ready to order — no downloads or installations required.',
    },
    {
      category: 'customer',
      question: 'How do I track my order?',
      answer: 'After placing your order, you\'ll receive an order ID. You can track your order status by entering the order ID on the tracking page. The restaurant will update the status as they prepare and serve your order.',
    },
    {
      category: 'customer',
      question: 'Can I leave a review for a dish?',
      answer: 'Absolutely! After dining, you can leave a review and rating for any dish you tried. Your feedback helps other customers make informed choices and helps restaurants improve their offerings.',
    },

    // Technical
    {
      category: 'technical',
      question: 'What devices support YummyNepal?',
      answer: 'YummyNepal works on any device with a modern web browser — smartphones, tablets, laptops, and desktops. The menu is fully responsive and optimized for mobile viewing.',
    },
    {
      category: 'technical',
      question: 'Is my data secure?',
      answer: 'Yes! We take data security seriously. All data is encrypted in transit using HTTPS. We use secure authentication methods and never share your data with third parties without your consent.',
    },
    {
      category: 'technical',
      question: 'What happens if there\'s a power outage or internet issue?',
      answer: 'All orders are stored securely in the cloud. If there\'s a temporary internet issue, staff can still take orders manually and input them into the system once the connection is restored. QR codes remain valid and work offline (they just link to the menu URL).',
    },
    {
      category: 'technical',
      question: 'Can I export my menu data?',
      answer: 'Yes! You can export your menu items, categories, and order data as needed. Contact our support team for assistance with data exports.',
    },

    // Pricing & Support
    {
      category: 'general',
      question: 'What support do you offer?',
      answer: 'We offer email and chat support during business hours. Priority support is included with our Premium and Enterprise plans. We also have comprehensive documentation and video tutorials to help you get started.',
    },
    {
      category: 'general',
      question: 'Can I upgrade or downgrade my plan?',
      answer: 'Yes! You can upgrade or downgrade your plan at any time from your dashboard. Changes take effect immediately, and you\'ll be prorated for the remainder of your billing cycle.',
    },
    {
      category: 'general',
      question: 'Do you offer training for restaurant staff?',
      answer: 'Yes! We provide onboarding support and training materials for your staff. For Enterprise customers, we offer personalized training sessions to ensure a smooth transition.',
    },
  ];

  const categories = [
    { id: 'all', label: 'All Questions' },
    { id: 'general', label: 'General' },
    { id: 'restaurant', label: 'For Restaurants' },
    { id: 'customer', label: 'For Customers' },
    { id: 'technical', label: 'Technical' },
  ];

  const filteredFaqs = activeCategory === 'all' 
    ? faqs 
    : faqs.filter(faq => faq.category === activeCategory);

  return (
    <div className="min-h-screen bg-[#FAF9F6] py-12 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-2 py-12">
         
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#513012] font-serif mb-4">
            Frequently Asked Questions
          </h1>
          <p className="text-gray-600 max-w-2xl mx-auto text-sm sm:text-base">
            Everything you need to know about YummyNepal — from getting started to managing your restaurant.
          </p>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-2 justify-center mb-8">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                activeCategory === cat.id
                  ? 'bg-[#513012] text-white shadow-lg'
                  : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* FAQ List */}
        <div className="space-y-3">
          {filteredFaqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden transition-all hover:shadow-md"
              >
                <button
                  id={`faq-trigger-${index}`}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${index}`}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="w-full px-5 sm:px-6 py-4 flex items-start justify-between gap-3 text-left hover:bg-gray-50/50 transition-colors"
                >
                  <span className="font-semibold text-gray-800 text-sm sm:text-base">
                    {faq.question}
                  </span>
                  <span className="shrink-0 mt-0.5">
                    {isOpen ? (
                      <ChevronUp className="w-5 h-5 text-[#513012]" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div
                    id={`faq-panel-${index}`}
                    role="region"
                    aria-labelledby={`faq-trigger-${index}`}
                    className="px-5 sm:px-6 pb-5 pt-1"
                  >
                    <div className="prose prose-sm max-w-none text-gray-600 border-t border-gray-100 pt-4">
                      {typeof faq.answer === 'string' ? (
                        <p>{faq.answer}</p>
                      ) : (
                        faq.answer
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Still Have Questions */}
        <div className="mt-16 bg-[#513012] rounded-2xl p-6 sm:p-8 text-center">
          <div className="max-w-2xl mx-auto">
            <MessageCircle className="w-10 h-10 text-white/60 mx-auto mb-4" />
            <h2 className="text-xl sm:text-2xl font-bold text-white font-serif mb-2">
              Still have questions?
            </h2>
            <p className="text-white/70 text-sm mb-6">
              We&apos;re here to help! Reach out to our support team and we&apos;ll get back to you within 24 hours.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#513012] rounded-lg font-semibold hover:bg-gray-100 transition-colors text-sm"
              >
                <Mail className="w-4 h-4" />
                Contact Us
              </Link>
              <a
                href="tel:+9779747957999"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 text-white rounded-lg font-semibold hover:bg-white/20 transition-colors text-sm border border-white/20"
              >
                <Phone className="w-4 h-4" />
                Call Us
              </a>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 text-white rounded-lg font-semibold hover:bg-white/20 transition-colors text-sm border border-white/20"
              >
                <ExternalLink className="w-4 h-4" />
                View Pricing
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}