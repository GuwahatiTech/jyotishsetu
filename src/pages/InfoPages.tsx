
import React, { useState } from 'react';
import {
  Info,
  Mail,
  Phone,
  Clock,
  Copy,
  Check,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';

import { useLanguage } from '../context/LanguageContext';
import { CALC_UI } from '../i18n/vedicLabels';
import {
  validateContactForm,
  type ContactFormInput,
  type ValidationErrorKey,
} from '../utils/validation';
import { SectionHeading } from '../components/SectionHeading';
import { NavagrahaDiagram } from '../components/artwork/NavagrahaDiagram';

/* -------------------------------------------------------------------------- */
/* CONTACT DETAILS                                                            */
/* -------------------------------------------------------------------------- */

const CONTACT_EMAIL = 'jyotishsetu26@gmail.com';
const CONTACT_PHONE = '+91 98642 56925';
const CONTACT_PHONE_LINK = 'tel:+919864256925';

/* -------------------------------------------------------------------------- */
/* ABOUT PAGE                                                                 */
/* -------------------------------------------------------------------------- */

export function AboutPage() {
  const { t } = useLanguage();
  const { about } = t.infoPages;

  return (
    <div className="min-h-screen bg-[#F8F0E3]">
      <section className="bg-[#351016] text-[#F8F0E3] border-b border-[#D8AD59]/30 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            as="h1"
            kicker={about.kicker}
            title={about.title}
            subtitle={about.lead}
            align="left"
            theme="dark"
          />
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7 space-y-5 text-[15px] sm:text-base text-[#3A1B16] leading-[1.85]">
            {about.paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}

            <div className="pt-8 mt-8 border-t border-[#D8AD59]/35">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#351016]">
                {about.pillarsTitle}
              </h2>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
                {about.pillars.map((pillar) => (
                  <div
                    key={pillar.title}
                    className="p-5 rounded-xl bg-[#FDF9F2] border border-[#D8AD59]/35 shadow-sm"
                  >
                    <h3 className="font-display text-base font-semibold text-[#351016]">
                      {pillar.title}
                    </h3>

                    <p className="mt-2 text-sm text-[#542D24] leading-relaxed">
                      {pillar.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="max-w-sm mx-auto p-4 rounded-2xl bg-[#FDF9F2] border border-[#D8AD59]/35 shadow-sm">
              <NavagrahaDiagram className="w-full h-auto rounded-xl" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* CONTACT PAGE                                                               */
/* -------------------------------------------------------------------------- */

export function ContactPage() {
  const { language, t } = useLanguage();
  const { contact } = t.infoPages;
  const ui = CALC_UI[language];

  const [form, setForm] = useState<ContactFormInput>({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const [errors, setErrors] = useState<
    Partial<Record<keyof ContactFormInput, ValidationErrorKey>>
  >({});

  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleChange = (
    field: keyof ContactFormInput,
    value: string,
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    if (errors[field]) {
      setErrors((previous) => {
        const next = { ...previous };
        delete next[field];
        return next;
      });
    }
  };

  /* ------------------------------------------------------------------------ */
  /* EMAIL CONTENT                                                            */
  /* ------------------------------------------------------------------------ */

  const formattedBody = `Name: ${form.name.trim()}
Email: ${form.email.trim()}
Subject: ${form.subject.trim()}

${form.message.trim()}`;

  const encodedRecipient = encodeURIComponent(CONTACT_EMAIL);
  const encodedSubject = encodeURIComponent(form.subject.trim());
  const encodedBody = encodeURIComponent(formattedBody);

  const mailtoHref =
    `mailto:${CONTACT_EMAIL}` +
    `?subject=${encodedSubject}` +
    `&body=${encodedBody}`;

  const gmailHref =
    `https://mail.google.com/mail/?view=cm&fs=1` +
    `&to=${encodedRecipient}` +
    `&su=${encodedSubject}` +
    `&body=${encodedBody}`;

  const yahooHref =
    `https://compose.mail.yahoo.com/` +
    `?to=${encodedRecipient}` +
    `&subject=${encodedSubject}` +
    `&body=${encodedBody}`;

  /* ------------------------------------------------------------------------ */
  /* FORM SUBMISSION                                                          */
  /* ------------------------------------------------------------------------ */

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const result = validateContactForm(form);

    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setCopied(false);
    setSubmitted(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedBody);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const resetForm = () => {
    setSubmitted(false);
    setCopied(false);
    setErrors({});

    setForm({
      name: '',
      email: '',
      subject: '',
      message: '',
    });
  };

  return (
    <div className="min-h-screen bg-[#F8F0E3]">

      {/* PAGE HEADING */}

      <section className="relative overflow-hidden bg-[#351016] text-[#F8F0E3] border-b border-[#D8AD59]/30 py-14 sm:py-20">
        <div className="absolute inset-0 pointer-events-none opacity-10">
          <div className="absolute -top-24 -right-16 w-80 h-80 rounded-full border border-[#D8AD59]" />
          <div className="absolute -top-12 -right-4 w-56 h-56 rounded-full border border-[#D8AD59]" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            as="h1"
            kicker={contact.kicker}
            title={contact.title}
            subtitle={contact.lead}
            align="left"
            theme="dark"
          />
        </div>
      </section>

      {/* CONTACT CONTENT */}

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">

          {/* CONTACT FORM */}

          <div className="lg:col-span-7">
            <div className="bg-[#FDF9F2] rounded-2xl border border-[#D8AD59]/40 shadow-sm overflow-hidden">

              <div className="p-6 sm:p-8 border-b border-[#D8AD59]/25">
                <p className="text-xs font-semibold tracking-[0.15em] uppercase text-[#95652C]">
                  JyotishSetu Support
                </p>

                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#351016]">
                  Send us a message
                </h2>

                <p className="mt-2 text-sm text-[#725044] leading-relaxed">
                  Share your feedback, questions, suggestions, or editorial enquiries.
                  We welcome your messages.
                </p>
              </div>

              <div className="p-6 sm:p-8">

                {/* PRIVACY NOTICE */}

                <div
                  role="note"
                  className="mb-7 p-4 rounded-lg bg-[#EFE3CE]/70 border border-[#D8AD59]/45 flex items-start gap-3"
                >
                  <Info
                    className="w-5 h-5 text-[#8C5320] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />

                  <p className="text-xs sm:text-sm text-[#542D24] leading-relaxed">
                    {contact.previewNotice}
                  </p>
                </div>

                {submitted ? (

                  /* INQUIRY PREVIEW */

                  <div className="py-3 space-y-5">

                    <div className="w-14 h-14 rounded-full bg-[#2B5A3C]/10 border border-[#2B5A3C]/30 text-[#2B5A3C] flex items-center justify-center">
                      <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                    </div>

                    <div>
                      <h2 className="font-display text-2xl font-semibold text-[#351016]">
                        {contact.successTitle}
                      </h2>

                      <p className="mt-2 text-sm sm:text-base text-[#542D24] leading-relaxed">
                        {contact.successBody}
                      </p>
                    </div>

                    {/* MESSAGE PREVIEW */}

                    <div className="p-4 rounded-lg bg-[#F8F0E3] border border-[#D8AD59]/40">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#95652C]">
                        Your inquiry
                      </p>

                      <pre className="text-sm text-[#351016] whitespace-pre-wrap break-words font-sans leading-relaxed">
                        {formattedBody}
                      </pre>
                    </div>

                    {/* EMAIL OPTIONS */}

                    <div className="space-y-3">

                      <p className="text-sm font-semibold text-[#351016]">
                        Choose your email service
                      </p>

                      {/* GMAIL */}

                      <a
                        href={gmailHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#D8AD59] text-[#2B0A10] text-sm font-semibold hover:brightness-105 transition-all"
                      >
                        <Mail className="w-4 h-4" aria-hidden="true" />
                        Open Gmail
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </a>

                      {/* YAHOO MAIL */}

                      <a
                        href={yahooHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#6001D2] text-white text-sm font-semibold hover:brightness-110 transition-all"
                      >
                        <Mail className="w-4 h-4" aria-hidden="true" />
                        Open Yahoo Mail
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </a>

                      {/* DEFAULT EMAIL APP */}

                      <a
                        href={mailtoHref}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#351016] text-[#F8F0E3] text-sm font-semibold hover:bg-[#4A1820] transition-all"
                      >
                        <Mail className="w-4 h-4" aria-hidden="true" />
                        Open Default Email App
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </a>

                    </div>

                    {/* COPY AND RESET */}

                    <div className="flex flex-col sm:flex-row gap-3">

                      <button
                        type="button"
                        onClick={handleCopy}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#D8AD59] bg-white text-[#351016] text-sm font-medium hover:bg-[#EFE3CE] transition-colors"
                      >
                        {copied ? (
                          <Check className="w-4 h-4 text-[#2B5A3C]" aria-hidden="true" />
                        ) : (
                          <Copy className="w-4 h-4" aria-hidden="true" />
                        )}

                        {copied ? ui.copiedBtn : ui.copyInquiryBtn}
                      </button>

                      <button
                        type="button"
                        onClick={resetForm}
                        className="flex-1 inline-flex items-center justify-center px-5 py-3 rounded-lg bg-[#EFE3CE] text-[#351016] text-sm font-medium hover:bg-[#E6D5B9] transition-colors"
                      >
                        {contact.sendAnotherBtn}
                      </button>

                    </div>

                    <p className="text-xs text-[#725044] leading-relaxed">
                      Your message has not been sent or stored.
                      Select your preferred email service, review the draft,
                      and press Send in your email account.
                    </p>

                  </div>

                ) : (

                  /* CONTACT FORM FIELDS */

                  <form onSubmit={handleSubmit} noValidate className="space-y-5">

                    {/* NAME AND EMAIL */}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-sm font-semibold text-[#351016] mb-2"
                        >
                          {contact.nameLabel}
                        </label>

                        <input
                          id="contact-name"
                          name="name"
                          type="text"
                          autoComplete="name"
                          value={form.name}
                          onChange={(event) =>
                            handleChange('name', event.target.value)
                          }
                          placeholder={contact.namePlaceholder}
                          aria-invalid={Boolean(errors.name)}
                          className="w-full h-12 px-4 rounded-lg bg-white border border-[#D8AD59]/50 text-sm text-[#351016] outline-none focus:ring-2 focus:ring-[#D8AD59]/40 focus:border-[#B98536]"
                        />

                        {errors.name && (
                          <p role="alert" className="mt-2 text-xs text-[#8E1C28]">
                            {t.validation[errors.name]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-sm font-semibold text-[#351016] mb-2"
                        >
                          {contact.emailLabel}
                        </label>

                        <input
                          id="contact-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          value={form.email}
                          onChange={(event) =>
                            handleChange('email', event.target.value)
                          }
                          placeholder={contact.emailPlaceholder}
                          aria-invalid={Boolean(errors.email)}
                          className="w-full h-12 px-4 rounded-lg bg-white border border-[#D8AD59]/50 text-sm text-[#351016] outline-none focus:ring-2 focus:ring-[#D8AD59]/40 focus:border-[#B98536]"
                        />

                        {errors.email && (
                          <p role="alert" className="mt-2 text-xs text-[#8E1C28]">
                            {t.validation[errors.email]}
                          </p>
                        )}
                      </div>

                    </div>

                    {/* SUBJECT */}

                    <div>
                      <label
                        htmlFor="contact-subject"
                        className="block text-sm font-semibold text-[#351016] mb-2"
                      >
                        {contact.subjectLabel}
                      </label>

                      <input
                        id="contact-subject"
                        name="subject"
                        type="text"
                        value={form.subject}
                        onChange={(event) =>
                          handleChange('subject', event.target.value)
                        }
                        placeholder={contact.subjectPlaceholder}
                        aria-invalid={Boolean(errors.subject)}
                        className="w-full h-12 px-4 rounded-lg bg-white border border-[#D8AD59]/50 text-sm text-[#351016] outline-none focus:ring-2 focus:ring-[#D8AD59]/40 focus:border-[#B98536]"
                      />

                      {errors.subject && (
                        <p role="alert" className="mt-2 text-xs text-[#8E1C28]">
                          {t.validation[errors.subject]}
                        </p>
                      )}
                    </div>

                    {/* MESSAGE */}

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="block text-sm font-semibold text-[#351016] mb-2"
                      >
                        {contact.messageLabel}
                      </label>

                      <textarea
                        id="contact-message"
                        name="message"
                        rows={6}
                        value={form.message}
                        onChange={(event) =>
                          handleChange('message', event.target.value)
                        }
                        placeholder={contact.messagePlaceholder}
                        aria-invalid={Boolean(errors.message)}
                        className="w-full p-4 rounded-lg bg-white border border-[#D8AD59]/50 text-sm text-[#351016] outline-none resize-y focus:ring-2 focus:ring-[#D8AD59]/40 focus:border-[#B98536]"
                      />

                      {errors.message && (
                        <p role="alert" className="mt-2 text-xs text-[#8E1C28]">
                          {t.validation[errors.message]}
                        </p>
                      )}
                    </div>

                    {/* SUBMIT */}

                    <button
                      type="submit"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-[#351016] text-[#F8F0E3] text-sm font-semibold hover:bg-[#4A1820] transition-colors"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      {contact.submitBtn}
                    </button>

                    <p className="text-xs text-[#806052] leading-relaxed">
                      Your details stay in your browser while preparing this inquiry.
                      Nothing is sent automatically.
                    </p>

                  </form>
                )}

              </div>
            </div>
          </div>

          {/* CONTACT INFORMATION */}

          <aside className="lg:col-span-5 space-y-5">

            {/* MAIN CONTACT CARD */}

            <div className="relative overflow-hidden p-6 sm:p-8 rounded-2xl bg-[#351016] text-[#F8F0E3] border border-[#D8AD59]/35 shadow-md">

              <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full border border-[#D8AD59]/20 pointer-events-none" />

              <div className="relative">

                <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D8AD59]">
                  Get in touch
                </p>

                <h2 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-[#EBD08D]">
                  {contact.officeTitle}
                </h2>

                <p className="mt-3 text-sm text-[#F8F0E3]/85 leading-relaxed">
                  {contact.officeBody}
                </p>

                <div className="mt-8 pt-6 border-t border-[#D8AD59]/25 space-y-6">

                  {/* EMAIL */}

                  <div className="flex items-start gap-4">

                    <div className="w-10 h-10 shrink-0 rounded-lg bg-[#D8AD59]/15 flex items-center justify-center">
                      <Mail
                        className="w-5 h-5 text-[#EBD08D]"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="min-w-0">

                      <p className="text-xs text-[#D8AD59] font-medium">
                        {contact.emailSupportLabel}
                      </p>

                      <a
                        href={`mailto:${CONTACT_EMAIL}`}
                        className="inline-block mt-1 text-sm sm:text-base text-[#F8F0E3] hover:text-[#EBD08D] transition-colors break-all"
                      >
                        {CONTACT_EMAIL}
                      </a>

                    </div>
                  </div>

                  {/* PHONE */}

                  <div className="flex items-start gap-4">

                    <div className="w-10 h-10 shrink-0 rounded-lg bg-[#D8AD59]/15 flex items-center justify-center">
                      <Phone
                        className="w-5 h-5 text-[#EBD08D]"
                        aria-hidden="true"
                      />
                    </div>

                    <div>

                      <p className="text-xs text-[#D8AD59] font-medium">
                        Phone
                      </p>

                      <a
                        href={CONTACT_PHONE_LINK}
                        className="inline-block mt-1 text-sm sm:text-base text-[#F8F0E3] hover:text-[#EBD08D] transition-colors"
                      >
                        {CONTACT_PHONE}
                      </a>

                    </div>
                  </div>

                  {/* OFFICE HOURS */}

                  <div className="flex items-start gap-4">

                    <div className="w-10 h-10 shrink-0 rounded-lg bg-[#D8AD59]/15 flex items-center justify-center">
                      <Clock
                        className="w-5 h-5 text-[#EBD08D]"
                        aria-hidden="true"
                      />
                    </div>

                    <div>

                      <p className="text-xs text-[#D8AD59] font-medium">
                        {contact.hoursLabel}
                      </p>

                      <p className="mt-1 text-sm sm:text-base text-[#F8F0E3]">
                        {contact.hoursValue}
                      </p>

                    </div>
                  </div>

                </div>
              </div>
            </div>

            {/* DIRECT EMAIL CARD */}

            <div className="p-6 rounded-2xl bg-[#FDF9F2] border border-[#D8AD59]/40">

              <div className="flex items-center gap-3">

                <div className="w-10 h-10 rounded-lg bg-[#EFE3CE] flex items-center justify-center">
                  <Mail className="w-5 h-5 text-[#8C5320]" aria-hidden="true" />
                </div>

                <div>

                  <h3 className="font-display text-lg font-semibold text-[#351016]">
                    Prefer email?
                  </h3>

                  <p className="text-xs text-[#725044]">
                    Write to our editorial desk directly.
                  </p>

                </div>
              </div>

              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#7A3B24] hover:text-[#351016] transition-colors"
              >
                Send an email
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>

            </div>

          </aside>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* LEGAL POLICY PAGES                                                         */
/* -------------------------------------------------------------------------- */

interface LegalPageProps {
  kind: 'privacy' | 'terms' | 'disclaimer';
}

export function LegalPolicyPage({ kind }: LegalPageProps) {
  const { t } = useLanguage();
  const doc = t.infoPages[kind];

  return (
    <div className="min-h-screen bg-[#F8F0E3]">

      <section className="bg-[#351016] text-[#F8F0E3] border-b border-[#D8AD59]/30 py-14 sm:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">

          <p className="text-xs font-medium tracking-[0.14em] text-[#EBD08D] uppercase">
            {doc.kicker}
          </p>

          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-semibold text-[#F8F0E3]">
            {doc.title}
          </h1>

          <p className="mt-3 text-xs text-[#EBD08D]/85">
            {doc.updated}
          </p>

        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">

        <div className="p-6 sm:p-10 rounded-2xl bg-[#FDF9F2] border border-[#D8AD59]/35 shadow-sm space-y-8">

          {doc.sections.map((section) => (

            <div key={section.heading}>

              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#351016]">
                {section.heading}
              </h2>

              <p className="mt-3 text-[15px] text-[#542D24] leading-[1.85]">
                {section.body}
              </p>

            </div>

          ))}

        </div>
      </section>
    </div>
  );
}
