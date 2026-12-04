"use client";

import { useTranslations } from "next-intl";
import { CURRENCY_OPTIONS } from "@/lib/pricing";
import { useState } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

export function SegmentedDemo() {
  const t = useTranslations("pricing");
  const [value, setValue] = useState<"pkr" | "usd">("pkr");
  return (
    <SegmentedControl
      label={t("currency")}
      value={value}
      onChange={setValue}
      options={CURRENCY_OPTIONS}
    />
  );
}
