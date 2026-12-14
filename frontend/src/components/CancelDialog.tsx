import { t } from '../i18n';
import { useState } from 'react';
import { api } from '../api';
import { dateTime } from '../labels';
import { WorkOrder } from '../types';
import { ErrorBox, Icon, Modal } from './ui';

const REASONS = [t("Жоспарым өзгерді"), t("Басқа уақытқа жазыламын"), t("Ақаулық өзі жойылды"), t("Басқа сервиске бардым")];

/** Жазылуды болдырмау терезесі (себебін таңдау) */
export default function CancelDialog({ order, onClose, onDone }: { order: WorkOrder; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/work-orders/${order.id}/cancel`, { reason: reason === 'other' ? other : reason });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={t("Жазылуды болдырмау")}
      sub={<>#{order.id} · {order.car.brand} {order.car.model} · {dateTime(order.scheduledAt)}</>}
      onClose={onClose}
    >
      <ErrorBox error={error} />
      <p className="muted">{t("Уақыт басқа клиенттерге босатылады. Кейін қайта жазыла аласыз.")}</p>
      <div className="chips">
        {REASONS.map((r) => (
          <button key={r} type="button" className={`chip ${reason === r ? 'on' : ''}`} onClick={() => setReason(r)}>{r}</button>
        ))}
        <button type="button" className={`chip ${reason === 'other' ? 'on' : ''}`} onClick={() => setReason('other')}>{t("Басқа себеп")}</button>
      </div>
      {reason === 'other' && (
        <label>
          {t("Себебі")}
          <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={300} autoFocus />
        </label>
      )}
      <div className="row">
        <button className="btn danger" disabled={busy || (reason === 'other' && !other.trim())} onClick={submit}>
          {busy && <span className="spin" />}<Icon name="ban" size={16} /> {t("Иә, болдырмау")}
        </button>
        <button className="btn ghost" onClick={onClose}>{t("Жоқ, қалдыру")}</button>
      </div>
    </Modal>
  );
}
