import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useUiStore } from '../../store/uiStore';

export function Toasts() {
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);
  if (!toast) return null;
  const Icon = toast.kind === 'success' ? CheckCircle2 : toast.kind === 'error' ? AlertTriangle : Info;
  const color = toast.kind === 'success' ? 'var(--green)' : toast.kind === 'error' ? 'var(--red)' : 'var(--blue)';
  return (
    <div className={`toast ${toast.kind}`} role="status">
      <Icon size={16} color={color} style={{ flex: '0 0 auto', marginTop: 1 }} />
      <div style={{ flex: 1 }}>{toast.message}</div>
      <button className="icon-btn sm" onClick={clearToast} aria-label="Dismiss message"><X size={13} /></button>
    </div>
  );
}
