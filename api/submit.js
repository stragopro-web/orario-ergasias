const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfvlAYIxoOw-YjAg68krYh7ehHtaGXGNNHTq-bvwjyc72I4dQ/formResponse?hl=el';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  let data;
  try { data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
  catch { return res.status(400).json({ error: 'Invalid input' }); }
  const { date, employee, start, end } = data || {};
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  const parsedDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
  if (!parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date ||
      typeof employee !== 'string' || !employee.trim() || employee.length > 120 || /[\u0000-\u001f]/.test(employee) ||
      typeof start !== 'string' || !timePattern.test(start) || typeof end !== 'string' || !timePattern.test(end)) {
    return res.status(400).json({ error: 'Invalid input' });
  }
  const [year, month, day] = date.split('-');
  const [startHour, startMinute] = start.split(':');
  const [endHour, endMinute] = end.split(':');
  const body = new URLSearchParams({
    'entry.1536766606_year': year,
    'entry.1536766606_month': String(Number(month)),
    'entry.1536766606_day': String(Number(day)),
    'entry.583823459': employee.trim(),
    'entry.1890602341_hour': String(Number(startHour)),
    'entry.1890602341_minute': startMinute,
    'entry.2088125975_hour': String(Number(endHour)),
    'entry.2088125975_minute': endMinute,
    fvv: '1', pageHistory: '0'
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(FORM_URL, {
      method: 'POST', body, redirect: 'follow', signal: controller.signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept-Language': 'el,en;q=0.8' }
    });
    const html = await response.text();
    // A 200 response can also be a validation or sign-in page. Require Google's
    // actual recorded-response confirmation; never treat transport success as a saved entry.
    const confirmed = /(?:Η απάντησή σας (?:καταγράφηκε|έχει καταγραφεί)|Your response has been recorded)/i.test(html);
    if (!response.ok || !confirmed) return res.status(502).json({ error: 'Submission not confirmed' });
    return res.status(200).json({ ok: true });
  } catch {
    // Do not retry: Google may already have saved the response before the connection failed.
    return res.status(502).json({ error: 'Submission not confirmed' });
  } finally { clearTimeout(timer); }
};
