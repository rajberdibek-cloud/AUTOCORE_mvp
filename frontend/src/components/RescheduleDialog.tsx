import { t } from '../i18n';
import { useState } from 'react';
import { api } from '../api';
import { dateTime, prettyDate } from '../labels';
import { Slot, WorkOrder } from '../types';
import { DatePicker, SlotPicker } from './BookingPickers';
import { ErrorBox, Icon, Modal } from './ui';

/** Жазылуды басқа күнге/уақытқа ауыстыру */
export default function RescheduleDialog({ order, onClose, onDone }: { order: WorkOrder; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const duration = (order.slots || 1) * 60;

  const save = async () => {
    if (!slot) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/work-orders/${order.id}/reschedule`, { scheduledAt: slot.start });
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setSlot(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal wide title={t("Жазылуды ауыстыру")} sub={<>#{order.id} · {order.car.brand} {order.car.model} {t("· қазір:")} {dateTime(order.scheduledAt)}</>} onClose={onClose}>
      <ErrorBox error={error} />
      <DatePicker date={date} duration={duration} exclude={order.id} onDate={(d) => { setDate(d); setSlot(null); }} />
      {date && (
        <>
          <h4>{prettyDate(date)} {t("— бос уақыттар")}</h4>
          <SlotPicker date={date} slot={slot} onSlot={setSlot} duration={duration} exclude={order.id} />
        </>
      )}
      <div className="row">
        <button className="btn primary" disabled={!slot || busy} onClick={save}>
          {busy && <span className="spin" />}<Icon name="calendar" size={16} />
          {slot && date ? t("{0}, {1} — ауыстыру", prettyDate(date), slot.time) : t("Жаңа уақытты таңдаңыз")}
        </button>
        <button className="btn ghost" onClick={onClose}>{t("Болдырмау")}</button>
      </div>
    </Modal>
  );
}
