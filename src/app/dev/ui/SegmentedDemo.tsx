"use client";

import { useState } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

export function SegmentedDemo() {
  const [value, setValue] = useState<"pkr" | "usd">("pkr");
  return (
    <SegmentedControl
      label="Pricing currency"
      value={value}
      onChange={setValue}
      options={[
        { value: "pkr", label: "Pakistan (PKR)" },
        { value: "usd", label: "Outside Pakistan (USD)" },
      ]}
    />
  );
}
