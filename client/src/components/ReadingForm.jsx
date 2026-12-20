import { useState } from 'react';
import { NOTE_MAX_LENGTH, SLOTS, VALUE_MAX, VALUE_MIN } from '../constants.js';

function emptyForm(defaultDate) {
  return { value: '', date: defaultDate, slot: SLOTS[0], note: '' };
}

function formFromReading(reading, defaultDate) {
  if (!reading) return emptyForm(defaultDate);
  return { value: String(reading.value), date: reading.date, slot: reading.slot, note: reading.note ?? '' };
}

export default function ReadingForm({ initialReading, defaultDate, submitting, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => formFromReading(initialReading, defaultDate));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);
  const isEditing = Boolean(initialReading);

  function update(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setSaved(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setSaved(false);
    const localErrors = {};
    const value = Number(form.value);
    if (form.value === '' || !Number.isInteger(value) || value < VALUE_MIN || value > VALUE_MAX) localErrors.value = `Enter a whole number between ${VALUE_MIN} and ${VALUE_MAX}.`;
    if (!form.date) localErrors.date = 'Choose a date.';
    if (!SLOTS.includes(form.slot)) localErrors.slot = 'Choose a meal slot.';
    if (form.note.length > NOTE_MAX_LENGTH) localErrors.note = `Note must be ${NOTE_MAX_LENGTH} characters or fewer.`;
    if (Object.keys(localErrors).length) { setFieldErrors(localErrors); return; }
    setFieldErrors({});
    try {
      await onSubmit({ value, date: form.date, slot: form.slot, note: form.note.trim() || null });
      setSaved(true);
      if (!isEditing) setForm(emptyForm(form.date));
    } catch (error) {
      setFieldErrors(error.fields ?? {});
      setFormError(error.message);
    }
  }

  return (
    <form className="reading-form" onSubmit={handleSubmit} noValidate>
      <div className="field"><label htmlFor="value">Glucose value <span className="muted">(mg/dL)</span></label><input id="value" name="value" type="number" inputMode="numeric" min={VALUE_MIN} max={VALUE_MAX} step="1" value={form.value} onChange={(event) => update('value', event.target.value)} aria-invalid={Boolean(fieldErrors.value)} placeholder="e.g. 110" required />{fieldErrors.value && <p className="field-error">{fieldErrors.value}</p>}</div>
      <div className="form-row">
        <div className="field"><label htmlFor="readingDate">Date</label><input id="readingDate" name="date" type="date" value={form.date} onChange={(event) => update('date', event.target.value)} aria-invalid={Boolean(fieldErrors.date)} required />{fieldErrors.date && <p className="field-error">{fieldErrors.date}</p>}</div>
        <div className="field"><label htmlFor="slot">Meal slot</label><select id="slot" name="slot" value={form.slot} onChange={(event) => update('slot', event.target.value)} aria-invalid={Boolean(fieldErrors.slot)}>{SLOTS.map((slot) => <option key={slot}>{slot}</option>)}</select>{fieldErrors.slot && <p className="field-error">{fieldErrors.slot}</p>}</div>
      </div>
      <div className="field"><label htmlFor="note">Note <span className="muted">(optional)</span></label><textarea id="note" name="note" rows={2} maxLength={NOTE_MAX_LENGTH} value={form.note} onChange={(event) => update('note', event.target.value)} aria-invalid={Boolean(fieldErrors.note)} placeholder="A note for this reading" />{fieldErrors.note && <p className="field-error">{fieldErrors.note}</p>}</div>
      <div className="form-actions"><button type="submit" className="button primary" disabled={submitting}>{submitting ? 'Saving…' : isEditing ? 'Save changes' : 'Add reading'}</button>{onCancel && <button type="button" className="button" onClick={onCancel} disabled={submitting}>Cancel</button>}<span className="form-status" role="status">{saved && !formError ? 'Reading saved.' : ''}</span></div>
      {formError && <p className="alert" role="alert">{formError}</p>}
    </form>
  );
}
