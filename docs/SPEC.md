# Khairiyat — Product Spec (summary for Claude Code)

The full living spec is at https://claude.ai/artifact/U88QcGffp9DBDh5VeY4hJR. This file is the build-relevant summary. If they conflict, ask.

## Users

- **Account holder (payer):** the adult child, abroad (pays USD) or in Pakistan (pays PKR). Uses the web dashboard.
- **Parent:** receives WhatsApp messages only. Never logs in.
- **Contacts:** siblings or a neighbour who receive alerts.

## Core flow (v1)

1. Each day at the parent's `checkin_time` (parent's timezone), send an approved WhatsApp **utility template** with quick-reply buttons "I'm fine" / "Need help", in the parent's language (Urdu or English at launch).
2. Reply "I'm fine" → check-in `replied_ok`; the dashboard shows OK.
3. No reply by +2h → send one reminder template.
4. No reply by +4h → status `missed`; alert all contacts by WhatsApp and email. Each alert has a "Checked, all good" link that stops escalation.
5. No contact acknowledges within +1h → alert the backup contact (the last `escalation_order`).
6. Reply "Need help" at any time → status `needs_help`; alert everyone immediately.
7. Every timing is configurable per parent. Defaults: 09:00, +2h, +4h, +5h.

## Data model

| Table | Key fields |
| --- | --- |
| accounts | id, email, name, market (pk / intl), currency, plan, payment_provider, provider_customer_id, subscription_status, paid_until |
| parents | id, account_id, name, whatsapp_number (E.164), language, timezone, checkin_time, reminder_after_min, alert_after_min, backup_after_min, active |
| contacts | id, parent_id, name, whatsapp_number, email, escalation_order |
| checkins | id, parent_id, scheduled_at, sent_at, wa_message_id, status (scheduled / sent / reminded / replied_ok / needs_help / missed), replied_at |
| alerts | id, checkin_id, contact_id, channel (whatsapp / email), sent_at, acknowledged_at |
| message_log | id, direction, wa_message_id, template, cost_usd, raw_payload, created_at |
| waitlist | id, name, email, whatsapp_number, payer_country, parent_city, created_at |

Turn on row-level security for every table; an account sees only its own rows.

## Reliability rules

- Jobs are idempotent: unique (parent_id, scheduled_at) on checkins, so nothing is ever sent twice.
- A failed WhatsApp send retries ×3 with backoff, then falls back to email for alerts.
- Verify the webhook signature with `WHATSAPP_APP_SECRET`.
- If the scheduler doesn't run for 5 minutes, alert the admin.

## Pricing (set by the payer's country)

| Market | Basic | Family | Provider |
| --- | --- | --- | --- |
| Pakistan | Rs 499/mo, Rs 4,999/yr | Rs 899/mo, Rs 8,999/yr | Safepay (cards, JazzCash, Easypaisa, Raast) + prepaid 3/6/12-month packs |
| International | $5.99/mo, $59/yr | $9.99/mo, $99/yr | Lemon Squeezy |

Basic: 1 parent, 2 contacts. Family: 2 parents, 5 contacts, weekly summary, voice-note check-ins (v2). 7-day free trial.

## Not in v1

Medical features, fall detection, GPS, wearables, AI voice calls, Hindi/Punjabi (v1.1). Always state that this is **not an emergency service**.
