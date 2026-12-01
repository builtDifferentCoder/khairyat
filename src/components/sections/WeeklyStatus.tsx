import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";

const WEEK = [
  { day: "Mon", time: "9:04" },
  { day: "Tue", time: "9:12" },
  { day: "Wed", time: "9:30" },
  { day: "Thu", time: "9:07" },
  { day: "Fri", time: "10:15" },
  { day: "Sat", time: "9:02" },
  { day: "Sun", time: "9:20" },
];

export function WeeklyStatus() {
  return (
    <section aria-labelledby="week-heading" className="bg-paper-100 py-16 md:py-24">
      <Container className="grid items-center gap-12 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 id="week-heading" className="text-3xl md:text-4xl">
            One look tells you how the week went.
          </h2>
          <p className="max-w-text">Your brothers and sisters can see it too.</p>
        </div>
        <Card elevated>
          <p className="font-semibold text-ink-900">Ammi — replied 7 of 7 days this week</p>
          <ul className="mt-6 grid grid-cols-7 gap-1">
            {WEEK.map(({ day, time }) => (
              <li key={day} className="flex flex-col items-center gap-2 text-center">
                <span className="text-sm text-ink-700">{day}</span>
                <span aria-hidden="true" className="size-dot rounded-pill bg-status-ok" />
                <span className="text-sm text-ink-900">
                  <span className="sr-only">replied at </span>
                  {time}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </Container>
    </section>
  );
}
