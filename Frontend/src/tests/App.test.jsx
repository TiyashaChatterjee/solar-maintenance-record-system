import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import LoginPage from '../pages/LoginPage';
import StatusBadge from '../components/common/StatusBadge';
import RoleGuard from '../components/layout/RoleGuard';
import RecordDetailModal from '../components/records/RecordDetailModal';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { ToastProvider } from '../context/ToastContext';
import { ThemeProvider } from '../context/ThemeContext';

const mockUseAuth = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('Frontend Component & Workflow Tests', () => {
  test('LoginPage renders inputs, demo quick-fill buttons, and bootstrap modal trigger', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false, login: vi.fn() });

    render(
      <ThemeProvider>
        <MemoryRouter>
          <ToastProvider>
            <LoginPage />
          </ToastProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByText('SolarOps')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Switch to night theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Switch to light theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Fill Admin/i }));
    expect(screen.getByLabelText(/Email Address/i)).toHaveValue('admin@solarops.edu');
    const passwordInput = screen.getByLabelText(/^Password$/i);
    expect(passwordInput).toHaveValue('Admin@123');
    expect(passwordInput).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: /Hide password/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');

    expect(
      screen.getByRole('button', { name: /Bootstrap Initial Admin/i })
    ).toBeInTheDocument();
  });

  test('StatusBadge renders standardized task and verification labels', () => {
    render(
      <>
        <StatusBadge value="awaiting_verification" />
        <StatusBadge value="needs_follow_up" />
        <StatusBadge value="pending_verification" />
      </>
    );
    expect(screen.getByText('Awaiting Verification')).toBeInTheDocument();
    expect(screen.getByText('Needs Follow-up')).toBeInTheDocument();
    expect(screen.getByText('Pending Verification')).toBeInTheDocument();
  });

  test('RoleGuard redirects Technician away from Admin-only route', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'technician' }, loading: false });

    render(
      <MemoryRouter initialEntries={['/technicians']}>
        <Routes>
          <Route path="/dashboard" element={<div>Dashboard View</div>} />
          <Route
            path="/technicians"
            element={
              <RoleGuard allowedRoles={['admin']}>
                <div>Admin Roster</div>
              </RoleGuard>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Dashboard View')).toBeInTheDocument();
    expect(screen.queryByText('Admin Roster')).not.toBeInTheDocument();
  });

  test('RecordDetailModal renders all 6 electrical readings and Admin verification controls', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'admin' }, loading: false });

    const sampleRecord = {
      _id: 'rec-1',
      targetScope: 'panel',
      siteId: { _id: 'site-1', name: 'North Rooftop' },
      panelId: { _id: 'pan-1', panelCode: 'SP-NB-001' },
      performedBy: { name: 'Rohan Verma' },
      submittedBy: { name: 'Rohan Verma' },
      maintenanceType: 'inspection',
      conditionFound: 'good',
      resultingPanelStatus: 'active',
      verificationStatus: 'pending_verification',
      durationMinutes: 30,
      performedAt: '2026-12-10T10:00:00.000Z',
      checklist: {
        surfaceCleaned: true,
        wiringInspected: true,
        mountingSecure: true,
        inverterChecked: true,
        shadingClear: true,
      },
      readings: {
        voltageBefore: 41.2,
        currentBefore: 8.5,
        powerBefore: 350.2,
        voltageAfter: 46.8,
        currentAfter: 9.8,
        powerAfter: 458.6,
      },
      notes: 'Verified output recovery.',
    };

    render(
      <ToastProvider>
        <RecordDetailModal record={sampleRecord} onClose={vi.fn()} onUpdated={vi.fn()} />
      </ToastProvider>
    );

    expect(screen.getByText('41.2 V')).toBeInTheDocument();
    expect(screen.getByText('8.5 A')).toBeInTheDocument();
    expect(screen.getByText('350.2 W')).toBeInTheDocument();
    expect(screen.getByText('46.8 V')).toBeInTheDocument();
    expect(screen.getByText('9.8 A')).toBeInTheDocument();
    expect(screen.getByText('458.6 W')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Approve & Verify/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reject \(Needs Follow-up\)/i })).toBeInTheDocument();
  });

  test('TaskFormModal hides panel selector when switching to Site-Wide Inspection', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'admin' }, loading: false });

    const sites = [{ _id: 's1', name: 'North Rooftop' }];
    const panels = [
      { _id: 'p1', panelCode: 'SP-001', serialNumber: 'SN-001', siteId: 's1', status: 'active' },
    ];
    const technicians = [{ id: 't1', name: 'Rohan', specialization: 'PV' }];

    render(
      <ToastProvider>
        <TaskFormModal
          isOpen
          onClose={vi.fn()}
          sites={sites}
          panels={panels}
          technicians={technicians}
          onSaved={vi.fn()}
        />
      </ToastProvider>
    );

    const scopeSelect = screen.getByDisplayValue('Site-Wide Inspection');
    expect(screen.queryByText(/SP-001/i)).not.toBeInTheDocument();

    fireEvent.change(scopeSelect, { target: { value: 'panel' } });
    expect(screen.getByText(/SP-001 — SN-001/i)).toBeInTheDocument();
  });
});
