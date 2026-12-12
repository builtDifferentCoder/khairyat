import { createElement } from "react";
import { ImageResponse } from "next/og";
import { tokens } from "@/styles/tokens";

export function generateStaticParams() {
  return [{ size: "192" }, { size: "512" }];
}

export async function GET(_request: Request, { params }: RouteContext<"/api/pwa-icon/[size]">) {
  const { size } = await params;
  if (size !== "192" && size !== "512") return new Response(null, { status: 404 });
  const dimension = Number(size);
  const colors = tokens.color;
  return new ImageResponse(
    createElement("div", { style: { display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: colors.plum.light } },
      createElement("div", { style: { display: "flex", width: "57%", height: "57%", borderRadius: tokens.radius.full, background: colors["sun-shade"].light } },
        createElement("div", { style: { width: "84%", height: "84%", borderRadius: tokens.radius.full, background: colors.sun.light } }))),
    { width: dimension, height: dimension },
  );
}
