import { Users, Clock, CalendarCheck, LogOut } from 'lucide-react';

export default function StatsGrid({ stats }) {
  const cards = [
    { label: 'Inside Neighbourhood', value: stats.insideNow ?? 0, icon: Users, color: '#34d399' },
    { label: 'Pending Approval', value: stats.pendingApproval ?? 0, icon: Clock, color: '#fbbf24' },
    { label: "Today's Total Visits", value: stats.todayTotal ?? 0, icon: CalendarCheck, color: '#38bdf8' },
    { label: 'Checked Out', value: stats.checkedOut ?? 0, icon: LogOut, color: '#a5b4fc' },
  ];

  return (
    <div className="stats-grid">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div className="stat-card" key={card.label}>
            <div>
              <div className="stat-label">{card.label}</div>
              <div className="stat-value">{card.value}</div>
            </div>
            <Icon size={26} color={card.color} />
          </div>
        );
      })}
    </div>
  );
}
