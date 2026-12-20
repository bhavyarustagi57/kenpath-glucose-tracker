import { rangeStatus } from '../format.js';

export default function ReadingList({ readings, onEdit, onDelete, editingId }) {
  if (readings.length === 0) return <div className="empty-state"><span className="empty-icon">◌</span><p>No readings for this date.</p><small>Add a reading above to start this report.</small></div>;
  return (
    <div className="table-wrapper">
      <table className="reading-table">
        <thead><tr><th scope="col">Meal slot</th><th scope="col">Value</th><th scope="col">Note</th><th scope="col" className="actions-column">Actions</th></tr></thead>
        <tbody>{readings.map((reading) => (
          <tr key={reading.id} className={editingId === reading.id ? 'row-editing' : undefined}>
            <td data-label="Meal slot"><span className="slot-tag">{reading.slot}</span></td>
            <td data-label="Value"><span className={`pill ${rangeStatus(reading.value)}`}>{reading.value}<span className="unit">mg/dL</span></span></td>
            <td data-label="Note" className="note-cell">{reading.note ?? <span className="muted">-</span>}</td>
            <td data-label="Actions" className="actions-column"><button type="button" className="link-button" onClick={() => onEdit(reading)}>Edit</button><button type="button" className="link-button danger" onClick={() => onDelete(reading)}>Delete</button></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
