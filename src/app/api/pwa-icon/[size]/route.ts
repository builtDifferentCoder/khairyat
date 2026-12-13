export function generateStaticParams() {
  return [{ size: "192" }, { size: "512" }];
}

export async function GET(request: Request, { params }: RouteContext<"/api/pwa-icon/[size]">) {
  const { size } = await params;
  if (size !== "192" && size !== "512") return new Response(null, { status: 404 });
  // Older installed manifests and workers may still request this URL.
  return Response.redirect(new URL(`/brand/khairyat-icon-${size}.png`, request.url), 308);
}
