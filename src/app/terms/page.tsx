// DRAFT — have this reviewed by a lawyer before launch.
import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms — Khairiyat",
  description: "The terms for using Khairiyat, including its limits, subscriptions, trial and cancellation.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="1 December 2026">
      <div
        role="note"
        aria-labelledby="not-emergency"
        className="mt-8 flex gap-4 rounded-md border-thin border-status-alert bg-marigold-100 p-6 text-ink-900"
      >
        <TriangleAlert aria-hidden="true" strokeWidth={1.5} className="mt-1 size-6 shrink-0 text-status-alert" />
        <div>
          <p id="not-emergency" className="m-0 font-semibold">
            Not an emergency or medical service
          </p>
          <p className="mt-2">
            Khairiyat only tells you when your parent hasn&apos;t replied. It does not call emergency services, a
            doctor or anyone else for help. In an emergency, call <strong>1122</strong> in Pakistan or your local
            emergency number.
          </p>
        </div>
      </div>

      <p>
        These terms are an agreement between you and Khairiyat. By creating an account or joining the waitlist, you
        agree to them.
      </p>

      <h2>The service</h2>
      <p>
        Each day, at the time you choose, Khairiyat sends your parent a WhatsApp message asking if they&apos;re okay.
        If they don&apos;t reply, we send a reminder, then alert you and the contacts you have added, by WhatsApp and
        email, at the times you set.
      </p>

      <h2>Its limits</h2>
      <ul>
        <li>
          <strong>We can&apos;t guarantee delivery.</strong> Messages depend on WhatsApp, email providers, mobile
          networks and your parent&apos;s phone. A message may arrive late or not at all.
        </li>
        <li>
          A missed reply doesn&apos;t mean something is wrong, and a reply doesn&apos;t mean everything is fine.
          Khairiyat is a helpful daily signal, not a safety guarantee.
        </li>
        <li>Khairiyat does not give medical advice and does not monitor health.</li>
        <li>
          You are responsible for having your parent&apos;s agreement to receive messages, and your contacts&apos;
          agreement to receive alerts.
        </li>
      </ul>

      <h2>Emergencies</h2>
      <p>
        If you think your parent is in danger, don&apos;t wait for Khairiyat. Call <strong>1122</strong> in Pakistan,
        or your local emergency number, straight away.
      </p>

      <h2>Subscriptions and the free trial</h2>
      <ul>
        <li>New subscriptions start with a 7-day free trial.</li>
        <li>
          After the trial, your plan renews every month or every year, depending on what you chose, until you
          cancel.
        </li>
        <li>
          Prices are shown on our website in Pakistani rupees or US dollars, depending on where you pay from.
        </li>
      </ul>

      <h2>Cancelling</h2>
      <p>
        You can cancel anytime from your account. Your parent stops getting messages the same day. You won&apos;t be
        charged again after you cancel.
      </p>

      <h2>Refunds</h2>
      <p>
        <strong>TODO(owner): refund policy.</strong>
      </p>

      <h2>Acceptable use</h2>
      <ul>
        <li>Only add people who have agreed to receive messages from Khairiyat.</li>
        <li>Don&apos;t use Khairiyat to send spam, harass anyone, or for anything illegal.</li>
        <li>Don&apos;t try to break, overload or misuse the service.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>

      <h2>Changes</h2>
      <p>
        If we change these terms, we&apos;ll update this page and tell account holders by email before the changes
        take effect.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
