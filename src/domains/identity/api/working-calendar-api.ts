export type HolidayDto = {
  id: string;
  startDate: string;
  endDate: string | null;
  name: string;
  repeatYearly: boolean;
};

export type WorkingCalendarDto = {
  id: string;
  workingDays: number[];
  dailyHoursMinutes: number;
  workStartTime: string;
  workEndTime: string;
  weeklyHours: number;
  timezone: string;
  holidays: HolidayDto[];
  revisionVersion: number | null;
};

function apiBase(): string {
  return (window as any)._env_?.REACT_APP_API_BASE_URL as string;
}

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseJson(res: Response) {
  return res.json().catch(() => ({}));
}

export async function fetchWorkingCalendar(): Promise<WorkingCalendarDto> {
  const res = await fetch(`${apiBase()}/api/system/settings/working-calendar`, {
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'Failed to load calendar');
  return data as WorkingCalendarDto;
}

export async function saveWorkingCalendarConfig(body: {
  workingDays: number[];
  dailyHoursMinutes: number;
  workStartTime: string;
  workEndTime: string;
}): Promise<WorkingCalendarDto> {
  const res = await fetch(`${apiBase()}/api/system/settings/working-calendar`, {
    method: 'PUT',
    headers: authHeaders(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'Failed to save calendar');
  return data as WorkingCalendarDto;
}

export async function createHoliday(body: {
  startDate: string;
  endDate?: string | null;
  name: string;
  repeatYearly?: boolean;
}): Promise<WorkingCalendarDto> {
  const res = await fetch(`${apiBase()}/api/system/settings/working-calendar/holidays`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'Failed to create holiday');
  return data as WorkingCalendarDto;
}

export async function updateHoliday(
  id: string,
  body: Partial<{ startDate: string; endDate: string | null; name: string; repeatYearly: boolean }>,
): Promise<WorkingCalendarDto> {
  const res = await fetch(`${apiBase()}/api/system/settings/working-calendar/holidays/${id}`, {
    method: 'PATCH',
    headers: authHeaders(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'Failed to update holiday');
  return data as WorkingCalendarDto;
}

export async function deleteHoliday(id: string): Promise<WorkingCalendarDto> {
  const res = await fetch(`${apiBase()}/api/system/settings/working-calendar/holidays/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
    credentials: 'include',
  });
  const data = await parseJson(res);
  if (!res.ok) throw new Error(typeof data?.message === 'string' ? data.message : 'Failed to delete holiday');
  return data as WorkingCalendarDto;
}
