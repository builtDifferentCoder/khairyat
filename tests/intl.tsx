import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import en from "../messages/en.json";
import ur from "../messages/ur.json";

const MESSAGES = { en, ur } as const;

/** Renders a component with next-intl's provider, as the app does. */
export function renderWithIntl(ui: ReactElement, locale: keyof typeof MESSAGES = "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      {ui}
    </NextIntlClientProvider>,
  );
}

export { en, ur };
