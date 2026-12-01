"use client";

import { useState } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

export function SegmentedDemo() {
  const [value, setValue] = useState<"pkr" | "usd">("pkr");
  return (
    <SegmentedControl
      label="Currency"
      value={value}
      onChange={setValue}
      options={[
        { value: "pkr", label: "PKR" },
        { value: "usd", label: "USD" },
      ]}
    />
  );
}
