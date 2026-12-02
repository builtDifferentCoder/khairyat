import type { ParentLanguage } from "@/lib/dashboard/types";

export const templateNames = {
  checkin: "khairyat_daily_checkin",
  reminder: "khairyat_checkin_reminder",
  missed: "khairyat_missed_checkin",
  help: "khairyat_need_help",
  backup: "khairyat_backup_contact",
} as const;

export type TemplateKind = keyof typeof templateNames;

export const templateLanguages = {
  en: { code: "en", needsReview: false, buttons: ["I'm fine", "Need help"], ack: "Checked, all good", thanks: "Thank you. We recorded your check-in." },
  ur: { code: "ur", needsReview: true, buttons: ["میں ٹھیک ہوں", "مدد چاہیے"], ack: "پوچھ لیا، سب ٹھیک ہے", thanks: "شکریہ۔ آپ کا جواب درج ہو گیا ہے۔" },
} as const;

export const templateCategory = "UTILITY";

export const templateBodies: Record<TemplateKind, Record<ParentLanguage, string>> = {
  checkin: {
    en: "Hello {{1}}, it's time for your daily Khairyat check-in. How are you today?",
    ur: "السلام علیکم {{1}}، خیریت پر روزانہ حال بتانے کا وقت ہے۔ آج آپ کیسے ہیں؟",
  },
  reminder: {
    en: "Hello {{1}}, this is a reminder to complete your scheduled Khairyat check-in. How are you today?",
    ur: "السلام علیکم {{1}}، یہ خیریت پر مقررہ وقت کا حال بتانے کی یاد دہانی ہے۔ آج آپ کیسے ہیں؟",
  },
  missed: {
    en: "Khairyat check-in update: {{1}} hasn't replied to today's check-in. Please reach out to see how they're doing. After checking in with them, use the button below to update Khairyat.",
    ur: "خیریت کی اطلاع: {{1}} نے آج اپنا حال نہیں بتایا۔ براہ کرم ان سے رابطہ کر کے حال پوچھ لیجیے۔ بات کرنے کے بعد نیچے دیے گئے بٹن سے خیریت کو بتائیں۔",
  },
  help: {
    en: "Khairyat check-in update: {{1}} selected Need help. Please reach out to ask what they need. After checking in with them, use the button below to update Khairyat.",
    ur: "خیریت کی اطلاع: {{1}} نے مدد چاہیے کا انتخاب کیا ہے۔ براہ کرم ان سے رابطہ کر کے پوچھیں کہ کیا چاہیے۔ بات کرنے کے بعد نیچے دیے گئے بٹن سے خیریت کو بتائیں۔",
  },
  backup: {
    en: "You're the backup contact for {{1}} on Khairyat. No contact has confirmed today's check-in follow-up. Please reach out, then use the button below to update Khairyat.",
    ur: "آپ خیریت پر {{1}} کے متبادل رابطہ ہیں۔ آج کسی رابطے نے حال پوچھنے کی تصدیق نہیں کی۔ براہ کرم ان سے رابطہ کریں، پھر نیچے دیے گئے بٹن سے خیریت کو بتائیں۔",
  },
};

export type TemplateMessage = {
  to: string;
  kind: TemplateKind;
  language: ParentLanguage;
  parentName: string;
} & ({ checkinId: string; ackToken?: never } | { checkinId?: never; ackToken: string });

export function replyPayload(answer: "fine" | "help", checkinId: string) {
  return `${answer}:${checkinId}`;
}
