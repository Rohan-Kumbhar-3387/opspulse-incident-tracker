import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertOctagon, RefreshCw, Server } from 'lucide-react';
import { opspulseApi } from './api/opspulseApi.js';
import { IncidentDrawer } from './components/IncidentDrawer.jsx';
import { IncidentFormModal } from './components/IncidentFormModal.jsx';
import { IncidentList } from './components/IncidentList.jsx';
import { ServiceFormModal } from './components/ServiceFormModal.jsx';
import { ServiceRegistry } from './components/ServiceRegistry.jsx';
import { SummaryCards } from './components/SummaryCards.jsx';
import { ToastStack } from './components/Toast.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('incidents');
  const [apiHealthy, setApiHealthy] = useState(true);
  const [globalError, setGlobalError] = useState('');

  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [serviceFilters, setServiceFilters] = useState({
    search: '',
    environment: '',
    status: '',
  });

  const [incidents, setIncidents] = useState([]);
  const [incidentPagination, setIncidentPagination] = useState(null);
  const [incidentsLoading, setIncidentsLoading] = useState(true);
  const [incidentFilters, setIncidentFilters] = useState({
    search: '',
    severity: '',
    status: '',
    environment: '',
    page: 1,
    limit: 10,
  });

  const [selectedIncident, setSelectedIncident] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [serviceModalTarget, setServiceModalTarget] = useState(null); // null | {} | serviceObj
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadHealthAndSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const [healthRes, summaryRes] = await Promise.all([
        opspulseApi.checkHealth(),
        opspulseApi.getAnalyticsSummary(),
      ]);
      setApiHealthy(healthRes.data?.status === 'ok');
      setSummary(summaryRes.data);
      setGlobalError('');
    } catch (err) {
      setApiHealthy(false);
      setGlobalError(err.message);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadServices = useCallback(async () => {
    setServicesLoading(true);
    try {
      const res = await opspulseApi.listServices(serviceFilters);
      setServices(res.data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setServicesLoading(false);
    }
  }, [serviceFilters, addToast]);

  const loadIncidents = useCallback(async () => {
    setIncidentsLoading(true);
    try {
      const res = await opspulseApi.listIncidents(incidentFilters);
      setIncidents(res.data);
      setIncidentPagination(res.pagination);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setIncidentsLoading(false);
    }
  }, [incidentFilters, addToast]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadHealthAndSummary(), loadServices(), loadIncidents()]);
  }, [loadHealthAndSummary, loadServices, loadIncidents]);

  useEffect(() => {
    loadHealthAndSummary();
  }, [loadHealthAndSummary]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadServices();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadServices]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadIncidents();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadIncidents]);

  const openIncidentDrawer = async (id) => {
    setDrawerOpen(true);
    setDrawerLoading(true);
    try {
      const res = await opspulseApi.getIncident(id);
      setSelectedIncident(res.data);
    } catch (err) {
      addToast(err.message, 'error');
      setDrawerOpen(false);
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleCreateIncident = async (payload) => {
    const res = await opspulseApi.createIncident(payload);
    addToast(`Created ${res.data.incidentCode}`);
    await refreshAll();
  };

  const handleUpdateIncident = async (id, payload) => {
    const res = await opspulseApi.updateIncident(id, payload);
    setSelectedIncident(res.data);
    addToast(`Updated ${res.data.incidentCode}`);
    await refreshAll();
  };

  const handleTransitionIncident = async (id, payload) => {
    const res = await opspulseApi.transitionStatus(id, payload);
    setSelectedIncident(res.data);
    addToast(`${res.data.incidentCode} moved to ${res.data.status}`);
    await refreshAll();
  };

  const handleAddNote = async (id, payload) => {
    const res = await opspulseApi.addNote(id, payload);
    setSelectedIncident(res.data);
    addToast('Timeline note added');
  };

  const handleDeleteIncident = async (id) => {
    await opspulseApi.deleteIncident(id);
    setDrawerOpen(false);
    setSelectedIncident(null);
    addToast('Incident deleted');
    await refreshAll();
  };

  const handleSaveService = async (payload) => {
    if (serviceModalTarget && serviceModalTarget._id) {
      await opspulseApi.updateService(serviceModalTarget._id, payload);
      addToast(`Updated ${payload.name}`);
    } else {
      await opspulseApi.createService(payload);
      addToast(`Registered ${payload.name}`);
    }
    await refreshAll();
  };

  const handleToggleMaintenance = async (svc) => {
    try {
      await opspulseApi.updateService(svc._id, {
        manualMaintenance: !svc.manualMaintenance,
      });
      addToast(
        !svc.manualMaintenance
          ? `${svc.name} placed in maintenance`
          : `${svc.name} exited maintenance`
      );
      await refreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeleteService = async (id, options) => {
    try {
      await opspulseApi.deleteService(id, options);
      addToast('Service removed');
      await refreshAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <Activity size={20} />
            </div>
            <div>
              <h1 className="brand-title">OpsPulse</h1>
              <p className="brand-subtitle">Cloud Service Health & Incident Management</p>
            </div>
          </div>

          <div className="topbar-actions">
            <nav className="nav-tabs" aria-label="Primary sections">
              <button
                type="button"
                className={`nav-tab ${activeTab === 'incidents' ? 'active' : ''}`}
                onClick={() => setActiveTab('incidents')}
              >
                <AlertOctagon size={15} />
                Incidents
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'services' ? 'active' : ''}`}
                onClick={() => setActiveTab('services')}
              >
                <Server size={15} />
                Services ({services.length})
              </button>
            </nav>

            <div className="health-pill" title="Backend & MongoDB connection status">
              <span className={`health-dot ${apiHealthy ? 'ok' : 'down'}`} />
              <span>{apiHealthy ? 'API Connected' : 'API Offline'}</span>
            </div>

            <button
              type="button"
              className="icon-btn"
              title="Refresh all data"
              onClick={refreshAll}
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {globalError && (
          <div className="alert-banner" style={{ marginBottom: '1rem' }}>
            {globalError}
          </div>
        )}

        <SummaryCards summary={summary} loading={summaryLoading} />

        {activeTab === 'incidents' ? (
          <IncidentList
            incidents={incidents}
            pagination={incidentPagination}
            filters={incidentFilters}
            loading={incidentsLoading}
            onFilterChange={(patch) => setIncidentFilters((prev) => ({ ...prev, ...patch }))}
            onPageChange={(page) => setIncidentFilters((prev) => ({ ...prev, page }))}
            onSelectIncident={openIncidentDrawer}
            onCreateClick={() => setShowIncidentModal(true)}
          />
        ) : (
          <ServiceRegistry
            services={services}
            loading={servicesLoading}
            filters={serviceFilters}
            onFilterChange={(patch) => setServiceFilters((prev) => ({ ...prev, ...patch }))}
            onCreateClick={() => setServiceModalTarget({})}
            onEditClick={(svc) => setServiceModalTarget(svc)}
            onToggleMaintenance={handleToggleMaintenance}
            onDeleteService={handleDeleteService}
          />
        )}
      </main>

      {drawerOpen && (
        <IncidentDrawer
          incident={selectedIncident}
          loading={drawerLoading}
          onClose={() => {
            setDrawerOpen(false);
            setSelectedIncident(null);
          }}
          onTransition={handleTransitionIncident}
          onAddNote={handleAddNote}
          onUpdate={handleUpdateIncident}
          onDelete={handleDeleteIncident}
        />
      )}

      {showIncidentModal && (
        <IncidentFormModal
          services={services}
          onClose={() => setShowIncidentModal(false)}
          onSubmit={handleCreateIncident}
        />
      )}

      {serviceModalTarget !== null && (
        <ServiceFormModal
          initialService={serviceModalTarget._id ? serviceModalTarget : null}
          onClose={() => setServiceModalTarget(null)}
          onSubmit={handleSaveService}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
