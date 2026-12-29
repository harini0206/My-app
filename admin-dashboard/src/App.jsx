import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, LayoutDashboard, Users, AlertTriangle, Megaphone, Shield, FileWarning, MessageSquareWarning, CarFront, BarChart3, Search, LogOut } from 'lucide-react';
import { authApi, visitorApi, userApi, alertApi, announcementApi, guardApi, sosApi, incidentApi, complaintApi, parkingApi } from './api/client';
import LoginView from './components/LoginView';
import StatsGrid from './components/StatsGrid';
import VisitorsTable from './components/VisitorsTable';
import UsersPanel from './components/UsersPanel';
import AlertsPanel from './components/AlertsPanel';
import AnnouncementsPanel from './components/AnnouncementsPanel';
import GuardsPanel from './components/GuardsPanel';
import IncidentsPanel from './components/IncidentsPanel';
import ComplaintsPanel from './components/ComplaintsPanel';
import ParkingPanel from './components/ParkingPanel';
import ReportsPanel from './components/ReportsPanel';
import GlobalSearchPanel from './components/GlobalSearchPanel';

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState('visitors');
  const [stats, setStats] = useState({});
  const [visitors, setVisitors] = useState([]);
  const [users, setUsers] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [sosList, setSosList] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [guards, setGuards] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [guardActivities, setGuardActivities] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [parkingSlots, setParkingSlots] = useState([]);
  const [parkingSummary, setParkingSummary] = useState({});
  const [parkingHistory, setParkingHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, visitorsRes, usersRes, alertsRes, sosRes, annRes, guardsRes, shiftsRes, actRes, incRes, cmpRes, slotsRes, parkHistRes] =
        await Promise.all([
          visitorApi.stats(),
          visitorApi.list({ limit: 100 }),
          userApi.list(),
          alertApi.list(),
          sosApi.list(),
          announcementApi.list(),
          guardApi.list(),
          guardApi.listShifts(),
          guardApi.listActivities(),
          incidentApi.list(),
          complaintApi.list(),
          parkingApi.listSlots(),
          parkingApi.history(),
        ]);
      setStats(statsRes.data);
      setVisitors(visitorsRes.data);
      setUsers(usersRes.data);
      setAlerts(alertsRes.data);
      setSosList(sosRes.data);
      setAnnouncements(annRes.data);
      setGuards(guardsRes.data);
      setShifts(shiftsRes.data);
      setGuardActivities(actRes.data);
      setIncidents(incRes.data);
      setComplaints(cmpRes.data);
      setParkingSlots(slotsRes.data);
      setParkingSummary(slotsRes.summary || {});
      setParkingHistory(parkHistRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('visora_token');
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    authApi
      .me()
      .then((res) => setUser(res.user))
      .catch(() => localStorage.removeItem('visora_token'))
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user, loadDashboardData]);

  async function handleStatusChange(id, status) {
    await visitorApi.updateStatus(id, status);
    await loadDashboardData();
  }

  async function handleToggleUser(id, isActive) {
    await userApi.toggleStatus(id, isActive);
    await loadDashboardData();
  }

  async function handleCreateAlert(payload) {
    await alertApi.create(payload);
    await loadDashboardData();
  }

  async function handleResolveAlert(id) {
    await alertApi.resolve(id);
    await loadDashboardData();
  }

  async function handleUpdateSosStatus(id, status) {
    await sosApi.updateStatus(id, status);
    await loadDashboardData();
  }

  async function handleCreateAnnouncement(payload) {
    await announcementApi.create(payload);
    await loadDashboardData();
  }

  async function handleUpdateAnnouncement(id, payload) {
    await announcementApi.update(id, payload);
    await loadDashboardData();
  }

  async function handleManageGuard(id, payload) {
    await guardApi.manage(id, payload);
    await loadDashboardData();
  }

  async function handleCreateShift(payload) {
    await guardApi.createShift(payload);
    await loadDashboardData();
  }

  async function handleUpdateShiftStatus(id, status) {
    await guardApi.updateShiftStatus(id, status);
    await loadDashboardData();
  }

  async function handleCreateIncident(payload) {
    await incidentApi.create(payload);
    await loadDashboardData();
  }

  async function handleAssignIncident(id, assigneeId) {
    await incidentApi.assign(id, assigneeId);
    await loadDashboardData();
  }

  async function handleUpdateIncidentStatus(id, status, resolutionNotes) {
    await incidentApi.updateStatus(id, status, resolutionNotes);
    await loadDashboardData();
  }

  async function handleManageComplaint(id, payload) {
    await complaintApi.manage(id, payload);
    await loadDashboardData();
  }

  async function handleCreateParkingSlot(payload) {
    await parkingApi.createSlot(payload);
    await loadDashboardData();
  }

  async function handleAllocateParkingSlot(payload) {
    await parkingApi.allocate(payload);
    await loadDashboardData();
  }

  async function handleReleaseParkingSlot(slotId) {
    await parkingApi.release(slotId);
    await loadDashboardData();
  }

  function handleLogout() {
    localStorage.removeItem('visora_token');
    setUser(null);
  }

  if (checkingAuth) {
    return (
      <div className="login-page">
        <p style={{ color: 'var(--text-muted)' }}>Connecting to Visora...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={setUser} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={20} />
          </div>
          <span>Visora</span>
        </div>

        <nav className="nav-list">
          <button
            className={`nav-item ${tab === 'visitors' ? 'active' : ''}`}
            onClick={() => setTab('visitors')}
          >
            <LayoutDashboard size={18} /> Visitor Logs
          </button>
          <button
            className={`nav-item ${tab === 'users' ? 'active' : ''}`}
            onClick={() => setTab('users')}
          >
            <Users size={18} /> Community Users
          </button>
          <button
            className={`nav-item ${tab === 'alerts' ? 'active' : ''}`}
            onClick={() => setTab('alerts')}
          >
            <AlertTriangle size={18} /> Security Alerts
          </button>
          <button
            className={`nav-item ${tab === 'announcements' ? 'active' : ''}`}
            onClick={() => setTab('announcements')}
          >
            <Megaphone size={18} /> Announcements
          </button>
          <button
            className={`nav-item ${tab === 'guards' ? 'active' : ''}`}
            onClick={() => setTab('guards')}
          >
            <Shield size={18} /> Guards & Shifts
          </button>
          <button
            className={`nav-item ${tab === 'incidents' ? 'active' : ''}`}
            onClick={() => setTab('incidents')}
          >
            <FileWarning size={18} /> Incidents
          </button>
          <button
            className={`nav-item ${tab === 'complaints' ? 'active' : ''}`}
            onClick={() => setTab('complaints')}
          >
            <MessageSquareWarning size={18} /> Complaints
          </button>
          <button
            className={`nav-item ${tab === 'parking' ? 'active' : ''}`}
            onClick={() => setTab('parking')}
          >
            <CarFront size={18} /> Parking
          </button>
          <button
            className={`nav-item ${tab === 'reports' ? 'active' : ''}`}
            onClick={() => setTab('reports')}
          >
            <BarChart3 size={18} /> Reports
          </button>
          <button
            className={`nav-item ${tab === 'search' ? 'active' : ''}`}
            onClick={() => setTab('search')}
          >
            <Search size={18} /> Global Search
          </button>
        </nav>

        <button className="nav-item" onClick={handleLogout}>
          <LogOut size={18} /> Sign Out
        </button>
      </aside>

      <main className="main-content">
        <div className="topbar">
          <div>
            <h1>Neighbourhood Command Center</h1>
            <p>Signed in as {user.name} ({user.email})</p>
          </div>
        </div>

        <StatsGrid stats={stats} />

        {tab === 'visitors' && (
          <VisitorsTable
            visitors={visitors}
            loading={loading}
            onRefresh={loadDashboardData}
            onStatusChange={handleStatusChange}
          />
        )}
        {tab === 'users' && (
          <UsersPanel
            users={users}
            currentUserId={user.id}
            onToggleActive={handleToggleUser}
          />
        )}
        {tab === 'alerts' && (
          <AlertsPanel
            alerts={alerts}
            sosList={sosList}
            onCreateAlert={handleCreateAlert}
            onResolveAlert={handleResolveAlert}
            onUpdateSosStatus={handleUpdateSosStatus}
          />
        )}
        {tab === 'announcements' && (
          <AnnouncementsPanel
            announcements={announcements}
            onCreateAnnouncement={handleCreateAnnouncement}
            onUpdateAnnouncement={handleUpdateAnnouncement}
          />
        )}
        {tab === 'guards' && (
          <GuardsPanel
            guards={guards}
            shifts={shifts}
            activities={guardActivities}
            onManageGuard={handleManageGuard}
            onCreateShift={handleCreateShift}
            onUpdateShiftStatus={handleUpdateShiftStatus}
          />
        )}
        {tab === 'incidents' && (
          <IncidentsPanel
            incidents={incidents}
            guards={guards}
            onCreateIncident={handleCreateIncident}
            onAssignIncident={handleAssignIncident}
            onUpdateStatus={handleUpdateIncidentStatus}
          />
        )}
        {tab === 'complaints' && (
          <ComplaintsPanel
            complaints={complaints}
            guards={guards}
            onManageComplaint={handleManageComplaint}
          />
        )}
        {tab === 'parking' && (
          <ParkingPanel
            slots={parkingSlots}
            summary={parkingSummary}
            history={parkingHistory}
            onCreateSlot={handleCreateParkingSlot}
            onAllocateSlot={handleAllocateParkingSlot}
            onReleaseSlot={handleReleaseParkingSlot}
          />
        )}
        {tab === 'reports' && <ReportsPanel />}
        {tab === 'search' && <GlobalSearchPanel />}
      </main>
    </div>
  );
}
