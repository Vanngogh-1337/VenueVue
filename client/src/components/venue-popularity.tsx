import { useQuery } from "@tanstack/react-query";

interface PopularityData {
  venueId: number;
  hourCounts: number[];
  dayCounts: number[];
  currentCount: number;
  peakHour: number;
  peakDay: number;
  totalCheckIns: number;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatHour(h: number): string {
  if (h === 0) return "12a";
  if (h < 12) return `${h}a`;
  if (h === 12) return "12p";
  return `${h - 12}p`;
}

function formatHourFull(h: number): string {
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

export default function VenuePopularity({ venueId }: { venueId: number }) {
  const { data, isLoading } = useQuery<PopularityData>({
    queryKey: ["/api/venues/" + venueId + "/popularity"],
    enabled: !!venueId,
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className="rounded-xl bg-gray-900/60 border border-gray-700/50 p-4 animate-pulse">
        <div className="h-4 bg-gray-700/50 rounded w-32 mb-3" />
        <div className="h-20 bg-gray-700/30 rounded" />
      </div>
    );
  }

  if (!data || data.totalCheckIns === 0) return null;

  const displayHours: number[] = [];
  for (let h = 6; h <= 23; h++) displayHours.push(h);
  displayHours.push(0, 1, 2);

  const maxHourCount = Math.max(...displayHours.map((h) => data.hourCounts[h]), 1);

  return (
    <div className="rounded-xl bg-gray-900/60 border border-gray-700/50 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-200">Busy Hours</h3>
        {data.currentCount > 0 && (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            {data.currentCount} here now
          </span>
        )}
      </div>

      <div className="flex items-end gap-[2px] h-16">
        {displayHours.map((h) => {
          const pct = (data.hourCounts[h] / maxHourCount) * 100;
          const isActive = pct > 0;
          return (
            <div
              key={h}
              className="flex-1 flex flex-col items-center justify-end h-full group relative"
            >
              <div
                className={`w-full rounded-t-sm transition-all ${
                  isActive
                    ? "bg-gradient-to-t from-cyan-500/80 to-cyan-400/40"
                    : "bg-gray-700/30"
                }`}
                style={{ height: `${Math.max(pct, 4)}%` }}
              />
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 hidden group-hover:block bg-gray-800 text-gray-200 text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap z-10 border border-gray-600/50">
                {formatHourFull(h)}: {data.hourCounts[h]}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-between text-[10px] text-gray-500 px-0.5">
        <span>6AM</span>
        <span>12PM</span>
        <span>6PM</span>
        <span>12AM</span>
      </div>

      <div className="flex gap-1">
        {DAY_SHORT.map((day, i) => {
          const maxDay = Math.max(...data.dayCounts, 1);
          const opacity = Math.max(0.15, data.dayCounts[i] / maxDay);
          return (
            <div
              key={day}
              className="flex-1 text-center rounded py-1 text-[10px] font-medium"
              style={{
                backgroundColor: `rgba(6, 182, 212, ${opacity})`,
                color: opacity > 0.5 ? "white" : "rgb(156, 163, 175)",
              }}
            >
              {day}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-gray-400">
        Busiest at{" "}
        <span className="text-cyan-400 font-medium">
          {formatHourFull(data.peakHour)}
        </span>{" "}
        on{" "}
        <span className="text-cyan-400 font-medium">
          {DAY_NAMES[data.peakDay]}s
        </span>
        <span className="text-gray-500 ml-1">
          · {data.totalCheckIns} total check-ins
        </span>
      </p>
    </div>
  );
}
