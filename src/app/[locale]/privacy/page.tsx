// DRAFT — have this reviewed by a lawyer before launch.
import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy — Khairiyat",
  description: "What Khairiyat collects, why, who processes it, and how to have it deleted.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="1 December 2026">
      <p>
        Khairiyat sends your parent a short WhatsApp message each morning and tells you if they don&apos;t reply. To
        do that we need a small amount of information. This page explains what we collect, why, who helps us process
        it, and how you can have it deleted.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>About you (the account holder who pays):</strong> your name, email address and phone number.
        </li>
        <li>
          <strong>About your parent:</strong> their name and WhatsApp number, plus the language, time zone and
          check-in time you choose.
        </li>
        <li>
          <strong>About your contacts</strong> (for example siblings or a neighbour): their name, WhatsApp number and
          email address, if you add them.
        </li>
        <li>
          <strong>Check-in replies:</strong> whether and when your parent replied (&ldquo;I&apos;m fine&rdquo; or
          &ldquo;Need help&rdquo;), and the alerts we sent.
        </li>
        <li>
          <strong>Payment status:</strong> your plan and whether your subscription is paid. We never see or store
          your card details; our payment providers handle them.
        </li>
      </ul>
      <p>
        If you join the waitlist, we collect your name, email, WhatsApp number, the country you live in and the city
        your parent lives in.
      </p>

      <h2>Why we use it</h2>
      <ul>
        <li>To send the daily check-in, reminders and alerts.</li>
        <li>To show you and your contacts the check-in history.</li>
        <li>To manage your account and subscription.</li>
        <li>To contact you about your account, and to tell waitlist members when Khairiyat opens in their area.</li>
        <li>To keep the service secure and working, and to fix problems.</li>
      </ul>

      <h2>Who processes it for us</h2>
      <p>We use these companies to run Khairiyat. They only process data on our instructions:</p>
      <ul>
        <li>
          <strong>Meta (WhatsApp)</strong> to deliver check-in messages and alerts.
        </li>
        <li>
          <strong>Supabase</strong> to store account, parent, contact and check-in data.
        </li>
        <li>
          <strong>Vercel</strong> to host the website.
        </li>
        <li>
          <strong>Resend</strong> to send emails.
        </li>
        <li>
          <strong>Lemon Squeezy</strong> to take payments in US dollars.
        </li>
        <li>
          <strong>Safepay</strong> to take payments in Pakistani rupees.
        </li>
      </ul>
      <p>Some of these companies store data outside Pakistan, including in the United States and Europe.</p>

      <h2>What we never do</h2>
      <ul>
        <li>We never sell your data, or your parent&apos;s data, to anyone.</li>
        <li>
          We never send marketing messages to your parent. They only get check-ins and reminders you have set up.
        </li>
      </ul>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is open. When you close your account, we delete your parent&apos;s and
        contacts&apos; details and the check-in history. We keep basic payment records for as long as the law
        requires. {/* TODO(owner): confirm deletion timeframe and record-keeping period. */}
        <strong>TODO(owner): confirm how many days deletion takes and how long payment records are kept.</strong>
      </p>
      <p>Waitlist details are kept until Khairiyat opens in your area, or until you ask us to delete them.</p>

      <h2>Deleting your data</h2>
      <p>
        You can ask us to delete your data, or your parent&apos;s or a contact&apos;s data, at any time. Email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the email address on your account, and we will
        confirm when it&apos;s done. A parent or contact can also ask us directly.
      </p>

      <h2>Age</h2>
      <p>
        Khairiyat accounts are for adults. You must be 18 or older to create an account or join the waitlist.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
