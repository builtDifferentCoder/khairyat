"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";

export function SegmentedDemo() {
  const t = useTranslations("dev");
  const [value, setValue] = useState<"on" | "off">("on");
  return (
    <>
      <FormField label={t("name")}>
        {(control) => <Input {...control} defaultValue={t("longName")} />}
      </FormField>
      <FormField label={t("email")} error={t("error")}>
        {(control) => <Input {...control} type="email" />}
      </FormField>
      <FormField label={t("disabled")}>
        {(control) => <Input {...control} disabled defaultValue={t("sampleEmail")} />}
      </FormField>
      <FormField label={t("notifications")}>
        {(control) => (
          <Select {...control} defaultValue="on">
            <option value="on">{t("enabled")}</option>
            <option value="off">{t("off")}</option>
          </Select>
        )}
      </FormField>
      <SegmentedControl label={t("notifications")} value={value} onChange={setValue}
        options={[{ value: "on", label: t("enabled") }, { value: "off", label: t("off") }]} />
    </>
  );
}
