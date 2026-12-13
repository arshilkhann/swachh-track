import React, { useState } from 'react';
import { StaffSidebarShell } from '../components/StaffSidebarShell';
import { useApp } from '../context/AppContext';
import { COLLECTION_STREAMS, NMC_DIVISIONS, UserAccount, UserRole } from '../types';

type MasterTab = 'users' | 'wards' | 'vehicles' | 'schedules';

export const AdminMasterDataScreen: React.FC = () => {
  const {
    users,
    wards,
    vehicles,
    schedules,
    notifications,
    markNotificationRead,
    t,
    addStaffUser,
    updateUserRole,
    toggleUserStatus,
    addWard,
    addVehicle,
    toggleVehicleStatus,
    addSchedule,
    toggleScheduleStatus,
  } = useApp();

  const unreadCriticalAlerts = notifications.filter(
    (n) => n.recipientRole === 'ADMIN' && n.category === 'SYSTEM_CRITICAL' && !n.read
  );

  const [activeTab, setActiveTab] = useState<MasterTab>('users');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('SUPERVISOR');
  const [editScope, setEditScope] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Add record modal fields
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [staffRole, setStaffRole] = useState<UserRole>('DRIVER');
  const [staffScope, setStaffScope] = useState('Zone A (Wards 01–12)');
  const [staffVehicle, setStaffVehicle] = useState('');

  const [wardCode, setWardCode] = useState('Ward 14');
  const [wardName, setWardName] = useState('');
  const [wardZone, setWardZone] = useState('Zone A');
  const [wardAreas, setWardAreas] = useState('');

  const [vehReg, setVehReg] = useState('');
  const [vehType, setVehType] = useState('Tipper Truck');
  const [vehZone, setVehZone] = useState('Zone A');

  const [schedWardArea, setSchedWardArea] = useState('');
  const [schedDivision, setSchedDivision] = useState('');
  const [schedRoute, setSchedRoute] = useState('');
  const [schedSource, setSchedSource] = useState('');
  const [schedStreams, setSchedStreams] = useState<string[]>([]);
  const [schedStart, setSchedStart] = useState('');
  const [schedEnd, setSchedEnd] = useState('');
  const [schedFreq, setSchedFreq] = useState('');
  const [schedVehicle, setSchedVehicle] = useState('');
  const [schedEffectiveDate, setSchedEffectiveDate] = useState('');

  const staffUsers = users.filter((u) => u.role !== 'CITIZEN');
  const driverUsers = users.filter((u) => u.role === 'DRIVER');

  const notify = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => {
      setFeedbackMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const openEditUser = (user: UserAccount) => {
    setEditingUser(user);
    setEditRole(user.role);
    setEditScope(user.scope);
  };

  const handleSaveEditUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !editScope.trim()) return;
    updateUserRole(editingUser.id, editRole, editScope.trim());
    notify(`Updated role for ${editingUser.name} to ${editRole}.`);
    setEditingUser(null);
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setSaveError('');
    setIsSaving(true);
    try {
      if (activeTab === 'users') {
        if (!staffName.trim() || !staffEmail.trim()) return;
        await addStaffUser({
          name: staffName,
          email: staffEmail,
          password: staffPassword,
          role: staffRole,
          scope: staffScope,
          vehicleNumber: staffRole === 'DRIVER' ? staffVehicle || undefined : undefined,
        });
        notify(`Added ${staffRole} account for ${staffName.trim()}.`);
        setStaffName('');
        setStaffEmail('');
        setStaffPassword('');
        setStaffVehicle('');
      } else if (activeTab === 'wards') {
        if (!wardCode.trim() || !wardName.trim()) return;
        const areasList = wardAreas
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        await addWard({
          code: wardCode,
          name: wardName,
          zone: wardZone,
          areas: areasList.length > 0 ? areasList : [wardName.trim()],
        });
        notify(`Added ${wardCode.trim()} — ${wardName.trim()}.`);
        setWardName('');
        setWardAreas('');
      } else if (activeTab === 'vehicles') {
        if (!vehReg.trim()) return;
        await addVehicle({
          registration: vehReg,
          type: vehType,
          zone: vehZone,
        });
        notify(`Added vehicle ${vehReg.trim().toUpperCase()}.`);
        setVehReg('');
      } else {
        if (!schedStreams.length || schedStart === schedEnd) {
          setSaveError('Choose at least one waste stream and distinct start and end times.');
          return;
        }
        await addSchedule({
          wardArea: schedWardArea,
          division: schedDivision,
          routeCode: schedRoute,
          sourceRef: schedSource,
          streams: schedStreams,
          windowIst: schedStart + " – " + schedEnd,
          frequency: schedFreq,
          vehicle: schedVehicle,
          effectiveFrom: schedEffectiveDate ? new Date(schedEffectiveDate + "T00:00:00+05:30").toISOString() : undefined,
        });
        notify(`Added collection schedule for ${schedWardArea.trim()}.`);
      }
      setShowAddModal(false);
    } catch (error: unknown) {
      setSaveError((error as { response?: { data?: { message?: string } } }).response?.data?.message
        ?? 'The record could not be saved.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <StaffSidebarShell
      mode="admin"
      activeRoute="admin-master"
      title={t('md_title')}
      subtitle={t('md_sub')}
      headerActions={
        <button
          type="button"
          onClick={() => { setSaveError(''); setStaffPassword(''); setShowAddModal(true); }}
          className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
        >
          {t('btn_add')}
        </button>
      }
    >
      {unreadCriticalAlerts.length > 0 && (
        <section
          role="alert"
          aria-label="Critical system status alerts"
          className="rounded bg-light-error-container border border-light-error/40 p-4 flex flex-col gap-2.5 text-light-on-error-container"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                gpp_maybe
              </span>
              <h2 className="font-title text-title-sm">
                {t('criticalAlertsBanner')} ({unreadCriticalAlerts.length})
              </h2>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {unreadCriticalAlerts.slice(0, 3).map((alert) => (
              <div
                key={alert.id}
                className="rounded bg-light-surface-container-lowest/90 border border-light-error/20 px-3 py-2 flex items-center justify-between gap-3 text-navy"
              >
                <div className="min-w-0">
                  <p className="font-label text-label-md">
                    {alert.title}{' '}
                    <span className="font-mono text-[11px] text-light-outline">
                      · {alert.timestampIst}
                    </span>
                  </p>
                  <p className="text-body-sm text-light-on-surface-variant">{alert.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => markNotificationRead(alert.id)}
                  className="px-2.5 py-1 rounded border border-light-outline-variant text-label-sm font-label text-navy hover:bg-light-surface-container-low shrink-0"
                >
                  {t('acknowledgeBtn')}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {feedbackMsg && (
        <div
          role="status"
          className="rounded bg-success-container border border-success/30 px-4 py-3 flex items-center justify-between gap-3 text-on-success-container"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              check_circle
            </span>
            <span className="font-label text-label-md">{feedbackMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-label-sm underline"
          >
            {t('dismiss')}
          </button>
        </div>
      )}

      {/* Module Tabs */}
      <div
        className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-3"
        role="tablist"
        aria-label="Master data modules"
      >
        {(
          [
            { id: 'users', label: t('tab_users') },
            { id: 'wards', label: t('tab_wards') },
            { id: 'vehicles', label: t('tab_vehicles') },
            { id: 'schedules', label: t('tab_schedules') },
          ] as { id: MasterTab; label: string }[]
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded font-label text-label-md transition-colors ${
                isSelected
                  ? 'bg-navy text-on-navy'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Users & Roles Panel */}
      {activeTab === 'users' && (
        <section className="rounded border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_staff')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_role')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_scope')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_acct')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant text-right"
                >
                  {t('th_action')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {staffUsers.map((u) => (
                <tr key={u.id} className="hover:bg-light-surface-container-low/50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy">{u.name}</p>
                    <p className="text-body-sm text-light-on-surface-variant">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-mono-sm text-navy">{u.role}</td>
                  <td className="px-4 py-3 text-body-md text-light-on-surface-variant">
                    {u.scope}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        u.status === 'ACTIVE'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="text-label-md text-light-primary hover:underline font-label"
                      >
                        {t('act_edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleUserStatus(u.id);
                          notify(
                            `${u.name} marked ${u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'}.`
                          );
                        }}
                        className="text-label-md text-light-secondary hover:underline font-label"
                      >
                        {u.status === 'ACTIVE' ? t('act_deact') : t('act_act')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Wards & Areas Panel */}
      {activeTab === 'wards' && (
        <section className="rounded border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
          <div className="p-5 border-b border-light-outline-variant">
            <h2 className="font-title text-title-md text-navy">{t('sec_wards')}</h2>
            <p className="text-body-md text-light-on-surface-variant mt-1">
              Ward 04 (Panchavati: Ramkund Gate, Makhmalabad), Ward 07 (Satpur: College Road, MIDC),
              Ward 12 (Cidco: Trimurti Chowk).
            </p>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('wardSingleLabel')}
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('thZone')}
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('thCoveredAreas')}
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('th_st')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {wards.map((w) => (
                <tr key={w.id} className="hover:bg-light-surface-container-low/50">
                  <td className="px-4 py-3 font-semibold text-navy">
                    {w.code} — {w.name}
                  </td>
                  <td className="px-4 py-3 text-body-md text-light-on-surface">{w.zone}</td>
                  <td className="px-4 py-3 text-body-md text-light-on-surface-variant">
                    {w.areas.join(', ')}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                      {w.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Vehicles & Drivers Panel */}
      {activeTab === 'vehicles' && (
        <section className="rounded border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
          <div className="p-5 border-b border-light-outline-variant">
            <h2 className="font-title text-title-md text-navy">{t('sec_fleet')}</h2>
            <p className="text-body-md text-light-on-surface-variant mt-1">
              MH-15-GV-4821 (Tipper Truck · Active), MH-15-GV-5104 (Compactor · Active),
              MH-15-GV-3910 (Maintenance).
            </p>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('th_veh')}
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('thVehicleType')}
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('thZone')}
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('thAssignedDriver')}
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant">
                  {t('th_st')}
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant text-right">
                  {t('th_action')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {vehicles.map((v) => {
                const assignedDriver = driverUsers.find((d) => d.vehicleNumber === v.registration);
                return (
                  <tr key={v.id} className="hover:bg-light-surface-container-low/50">
                    <td className="px-4 py-3 font-mono text-mono-sm font-semibold text-navy">
                      {v.registration}
                    </td>
                    <td className="px-4 py-3 text-body-md text-light-on-surface">{v.type}</td>
                    <td className="px-4 py-3 text-body-md text-light-on-surface-variant">
                      {v.zone}
                    </td>
                    <td className="px-4 py-3 text-body-md text-light-on-surface-variant">
                      {assignedDriver
                        ? `${assignedDriver.name} (${assignedDriver.driverCode})`
                        : t('unassignedLabel')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          v.status === 'Active'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {v.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          toggleVehicleStatus(v.id);
                          notify(
                            `${v.registration} moved to ${
                              v.status === 'Active' ? 'Maintenance' : 'Active'
                            }.`
                          );
                        }}
                        className="text-label-md text-light-primary hover:underline font-label"
                      >
                        {v.status === 'Active' ? t('markMaintBtn') : t('markActiveBtn')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* Categories & Schedules Panel */}
      {activeTab === 'schedules' && (
        <section className="rounded border border-light-outline-variant bg-light-surface-container-lowest overflow-x-auto">
          <div className="p-4 border-b border-light-outline-variant flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-md text-navy">{t('sec_sched')}</h2>
              <p className="text-body-sm text-light-on-surface-variant">{t('sec_sched_sub')}</p>
            </div>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_wa')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_win')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_freq')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_veh')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant"
                >
                  {t('th_st')}
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-light-on-surface-variant text-right"
                >
                  {t('th_action')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {schedules.map((sch) => (
                <tr key={sch.id} className="hover:bg-light-surface-container-low/50">
                  <td className="px-4 py-3 font-semibold text-navy">{sch.wardArea}<p className="text-body-sm font-normal">{sch.division && sch.routeCode ? sch.division + " · " + sch.routeCode : "Unverified legacy schedule"}</p>{sch.sourceRef && <p className="text-body-sm font-normal">{sch.sourceRef}</p>}</td>
                  <td className="px-4 py-3 font-mono text-mono-sm tabular-nums">{sch.windowIst}</td>
                  <td className="px-4 py-3 text-body-md">{sch.frequency}<p className="text-body-sm">{sch.streams.join(", ")}</p></td>
                  <td className="px-4 py-3 font-mono text-mono-sm">{sch.vehicle}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        sch.status === 'ACTIVE'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {sch.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        toggleScheduleStatus(sch.id);
                        notify(`Schedule for ${sch.wardArea} updated.`);
                      }}
                      className="text-label-md text-light-primary hover:underline font-label"
                    >
                      {sch.status === 'ACTIVE' ? t('act_deact') : t('act_act')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Architecture Boundary Note */}
      <aside className="rounded bg-light-surface-container-low border border-light-outline-variant p-4 flex items-start gap-3">
        <span
          className="material-symbols-outlined text-light-secondary text-title-lg shrink-0"
          aria-hidden="true"
        >
          info
        </span>
        <p className="text-body-sm text-light-on-surface-variant">{t('tenant_note')}</p>
      </aside>

      {/* Edit Role Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-navy/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-role-title"
        >
          <div className="w-full max-w-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="edit-role-title" className="font-headline text-headline-sm text-navy">
                {t('act_edit')} — {editingUser.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container"
                aria-label="Close"
              >
                <span className="material-symbols-outlined text-title-md">close</span>
              </button>
            </div>
            <form onSubmit={handleSaveEditUser} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-navy">{t('th_role')}</span>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
                >
                  <option value="SUPERVISOR">SUPERVISOR</option>
                  <option value="DRIVER">DRIVER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-navy">{t('th_scope')}</span>
                <input
                  type="text"
                  required
                  value={editScope}
                  onChange={(e) => setEditScope(e.target.value)}
                  className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                />
              </label>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant text-navy font-label text-label-md hover:bg-light-surface-container-low"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                >
                  {t('saveChanges')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Record Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-navy/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-record-title"
        >
          <div className="w-full max-w-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="add-record-title" className="font-headline text-headline-sm text-navy">
                {t('btn_add')} ·{' '}
                {activeTab === 'users'
                  ? t('tab_users')
                  : activeTab === 'wards'
                  ? t('tab_wards')
                  : activeTab === 'vehicles'
                  ? t('tab_vehicles')
                  : t('tab_schedules')}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container"
                aria-label="Close"
              >
                <span className="material-symbols-outlined text-title-md">close</span>
              </button>
            </div>

            <form onSubmit={handleAddRecord} className="flex flex-col gap-3.5">
              {saveError && <p role="alert">{saveError}</p>}
              {activeTab === 'users' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('th_staff')}</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Suresh Patil"
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('officialEmailLabel')}</span>
                    <input
                      type="email"
                      required
                      placeholder="suresh.patil@nmc.gov.in"
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">Initial password</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                      value={staffPassword}
                      onChange={e => setStaffPassword(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('th_role')}</span>
                    <select
                      value={staffRole}
                      onChange={(e) => setStaffRole(e.target.value as UserRole)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
                    >
                      <option value="DRIVER">DRIVER</option>
                      <option value="SUPERVISOR">SUPERVISOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </label>
                  {staffRole === 'DRIVER' ? (
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-navy">{t('assignedVehicleLabel')}</span>
                      <select
                        value={staffVehicle}
                        onChange={(e) => setStaffVehicle(e.target.value)}
                        className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
                      >
                        <option value="">{t('unassignedLabel')}</option>
                        {vehicles.map((v) => (
                          <option key={v.id} value={v.registration}>
                            {v.registration} ({v.type})
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-navy">{t('th_scope')}</span>
                      <input
                        type="text"
                        required
                        value={staffScope}
                        onChange={(e) => setStaffScope(e.target.value)}
                        className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                      />
                    </label>
                  )}
                </>
              )}

              {activeTab === 'wards' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('wardCodeLabel')}</span>
                    <input
                      type="text"
                      required
                      value={wardCode}
                      onChange={(e) => setWardCode(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('wardNameLabel')}</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Indira Nagar"
                      value={wardName}
                      onChange={(e) => setWardName(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('thZone')}</span>
                    <select
                      value={wardZone}
                      onChange={(e) => setWardZone(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
                    >
                      <option value="Zone A">Zone A</option>
                      <option value="Zone B">Zone B</option>
                      <option value="Zone C">Zone C</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">
                      {t('areasCommaLabel')}
                    </span>
                    <input
                      type="text"
                      placeholder="Rane Nagar, Pathardi Phata"
                      value={wardAreas}
                      onChange={(e) => setWardAreas(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                    />
                  </label>
                </>
              )}

              {activeTab === 'vehicles' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('regNumberLabel')}</span>
                    <input
                      type="text"
                      required
                      placeholder="MH-15-GV-6240"
                      value={vehReg}
                      onChange={(e) => setVehReg(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md font-mono"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('thVehicleType')}</span>
                    <select
                      value={vehType}
                      onChange={(e) => setVehType(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
                    >
                      <option value="Tipper Truck">Tipper Truck</option>
                      <option value="Compactor">Compactor</option>
                      <option value="Auto Tipper">Auto Tipper</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('thZone')}</span>
                    <select
                      value={vehZone}
                      onChange={(e) => setVehZone(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
                    >
                      <option value="Zone A">Zone A</option>
                      <option value="Zone B">Zone B</option>
                    </select>
                  </label>
                </>
              )}

              {activeTab === 'schedules' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">Service area / locality</span>
                    <input
                      type="text"
                      required
                      value={schedWardArea}
                      onChange={(e) => setSchedWardArea(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    NMC division
                    <select required value={schedDivision} onChange={e => setSchedDivision(e.target.value)}>
                      <option value="">Choose a division</option>
                      {NMC_DIVISIONS.map(division => <option key={division}>{division}</option>)}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    Ghantagadi route code
                    <input required maxLength={80} value={schedRoute} onChange={e => setSchedRoute(e.target.value)} />
                  </label>
                  <label className="flex flex-col gap-1">
                    NMC or contractor schedule reference
                    <input required maxLength={250} value={schedSource} onChange={e => setSchedSource(e.target.value)} />
                  </label>
                  <label className="flex flex-col gap-1">Effective date (IST)<input type="date" value={schedEffectiveDate} onChange={e => setSchedEffectiveDate(e.target.value)} /></label>
                  <fieldset className="flex flex-wrap gap-3">
                    <legend>Waste streams collected</legend>
                    {COLLECTION_STREAMS.map(stream => (
                      <label key={stream} className="flex gap-1">
                        <input type="checkbox" checked={schedStreams.includes(stream)} onChange={e => {
                          const checked = e.target.checked;
                          setSchedStreams(previous => checked ? [...previous, stream] : previous.filter(item => item !== stream));
                        }} />
                        {stream}
                      </label>
                    ))}
                  </fieldset>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">Start (IST)<input type="time" required value={schedStart} onChange={e => setSchedStart(e.target.value)} /></label>
                    <label className="flex flex-col gap-1">End (IST)<input type="time" required value={schedEnd} onChange={e => setSchedEnd(e.target.value)} /></label>
                  </div>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('th_freq')}</span>
                    <input
                      type="text"
                      required
                      value={schedFreq}
                      onChange={(e) => setSchedFreq(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-navy">{t('th_veh')}</span>
                    <select
                      required
                      value={schedVehicle}
                      onChange={(e) => setSchedVehicle(e.target.value)}
                      className="rounded border border-light-outline-variant px-3 py-2 text-body-md bg-light-surface-container-lowest"
                    >
                      <option value="">Choose a collection vehicle</option>
                      {vehicles.filter(v => v.status === "Active").map((v) => (
                        <option key={v.id} value={v.registration}>
                          {v.registration} ({v.type})
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant text-navy font-label text-label-md hover:bg-light-surface-container-low"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                >
                  {t('btn_add')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </StaffSidebarShell>
  );
};
