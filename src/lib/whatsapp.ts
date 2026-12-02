/** True once the WhatsApp Cloud API is configured (feature 07). Until then the dashboard says check-ins haven't started. */
export function whatsappLive(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}
