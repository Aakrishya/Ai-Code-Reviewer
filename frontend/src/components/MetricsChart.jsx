import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip } from 'recharts';

export default function MetricsChart({ metrics, score }) {
  const data = Object.entries(metrics || {}).map(([key, value]) => ({
    subject: key.charAt(0).toUpperCase() + key.slice(1),
    issues: value,
    fullMark: 10,
  }));

  if (data.length === 0) return null;

  return (
    <div style={{ background: 'var(--bg3)', borderRadius: 'var(--radius-lg)', padding: '1.25rem' }}>
      <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '1rem' }}>
        Issue Distribution
      </p>
      <ResponsiveContainer width="100%" height={220}>
        <RadarChart data={data}>
          <PolarGrid stroke="var(--border2)" />
          <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--text2)', fontSize: 11, fontFamily: 'DM Sans' }} />
          <Radar name="Issues" dataKey="issues" stroke="#7c6ff7" fill="#7c6ff7" fillOpacity={0.18} strokeWidth={2} />
          <Tooltip
            contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border2)', borderRadius: 8, fontSize: 12 }}
            labelStyle={{ color: 'var(--text)' }}
            itemStyle={{ color: 'var(--accent2)' }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
