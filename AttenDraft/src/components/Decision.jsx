import { Check, X } from 'lucide-react';
import { Button, useConfirm, useToast } from './ui.jsx';

// Approve / Reject pair. Rejections need remarks (a business rule on every approval chain); approvals may carry optional remarks.
export default function Decision({ subject, enabled = true, onDecide, size = 'sm', approveText = 'Approve', rejectText = 'Reject' }) {
  const confirm = useConfirm(); const toast = useToast();
  const run = async (approve) => {
    const remarks = await confirm({
      title: `${approve ? approveText : rejectText} ${subject}?`, confirmText: approve ? approveText : rejectText, danger: !approve,
      message: approve ? 'You can add optional remarks for the record.' : 'Remarks are required when rejecting. They are shared with the applicant.',
      input: { label: approve ? 'Remarks (optional)' : 'Reason for rejection', required: !approve, max: 1000 },
    });
    if (remarks === false) return;
    try { await onDecide(approve, remarks); toast.success(approve ? 'Approved.' : 'Rejected.'); } catch (x) { toast.error(x.message); }
  };
  return (<div className="row" style={{ gap: 6 }}><Button size={size} variant="ok" icon={Check} disabled={!enabled} onClick={() => run(true)}>{approveText}</Button><Button size={size} variant="danger-ghost" icon={X} disabled={!enabled} onClick={() => run(false)}>{rejectText}</Button></div>);
}
