import { useMemo } from 'react';
import { Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ResponsiveContainer, Scatter, ComposedChart } from 'recharts';

/** Lazily loaded (React.lazy) - pulls recharts out of the initial bundle. */
export default function DetailChart({ record, dates }) {
  // OPT #5: chart data cached per selected record
  const data = useMemo(
    () =>
      dates.map((d, i) => ({
        date: d.slice(5),
        ndviRaw: record.cloud[i] ? null : record.ndviRaw[i],
        ndviSmooth: record.ndviSmooth[i],
        ndreSmooth: record.ndreSmooth[i],
        cloud: record.cloud[i] ? record.ndviRaw[i] : null,
      })),
    [record, dates],
  );
  return (
    <div style={{ width: '100%', height: 230 }}>
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e3e8e3" />
          <XAxis dataKey="date" fontSize={11} interval={3} />
          <YAxis domain={[0, 1]} fontSize={11} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="ndviRaw" name="NDVI (clear obs.)" stroke="#9e9e9e" dot={{ r: 2 }} strokeWidth={1} connectNulls={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="ndviSmooth" name="NDVI gap-filled + SG" stroke="#2e7d32" dot={false} strokeWidth={2} isAnimationActive={false} />
          <Line type="monotone" dataKey="ndreSmooth" name="NDRE gap-filled + SG" stroke="#6a1b9a" dot={false} strokeWidth={2} isAnimationActive={false} />
          <Scatter dataKey="cloud" name="Cloud-masked" fill="#ef5350" isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
