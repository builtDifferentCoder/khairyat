export type Profile = {
  user_id: string;
  current_streak?: number;
  best_streak?: number;
  streak_updated_on?: string | null;
  setup_pending?: boolean;
  display_name: string;
  timezone: string;
  checkin_time: string;
  reminder_after_minutes: number;
  alert_after_minutes: number;
  paused_until: string | null;
  shared_phone?: string | null;
};

export type Person = {
  id: string;
  name: string;
  email: string | null;
  mail_id?: string | null;
  delivery_status?: "sent" | "delivered" | "bounced" | "failed" | null;
  relationship: string | null;
  status: "invited" | "accepted" | "declined" | "removed";
  invited_at: string | null;
  contact_user_id: string | null;
};

export type Checkin = {
  id: string;
  local_date: string;
  ask_at: string;
  remind_at: string;
  alert_at: string;
  asked_at: string | null;
  reminded_at: string | null;
  checked_in_at: string | null;
  status: "pending" | "checked_in" | "missed" | "paused";
};

export type CheckinDay = Pick<Checkin, "id" | "local_date" | "status">;

export type ProfileChanges = Partial<Omit<Profile, "user_id">>;

export type WatchEntry = {
  person_id: string;
  name: string;
  alertsOff?: boolean;
  request: boolean;
  reciprocal?: "added" | "sent" | null;
  timezone: string | null;
  paused: boolean | null;
  checkin_id: string | null;
  status: Checkin["status"] | null;
  asked_at: string | null;
  alert_at: string | null;
  checked_in_at: string | null;
  resolved_at: string | null;
  phone: string | null;
};
