"use client";

import { useCallback, useState } from "react";
import { cn } from "@/lib/cn";

export function AccountAvatar({ name, photo }: { name: string; photo?: string }) {
  const [loaded, setLoaded] = useState(false);
  const checkImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete) setLoaded(image.naturalWidth > 0);
  }, []);

  return (
    <span aria-hidden="true" className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-primary text-sm font-semibold text-on-primary">
      {!loaded && Array.from(name)[0]?.toUpperCase()}
      {photo && (
        // Account photos are loaded by the browser from their provider.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={checkImage}
          src={photo}
          alt=""
          width={32}
          height={32}
          referrerPolicy="no-referrer"
          className={cn("absolute inset-0 size-full object-cover", !loaded && "opacity-0")}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
        />
      )}
    </span>
  );
}
