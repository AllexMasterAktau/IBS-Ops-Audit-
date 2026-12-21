import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { QualificationStatus } from '../types/audit';

interface StatusPillProps {
  status: QualificationStatus;
  label: string;
  compact?: boolean;
}

export function StatusPill({ status, label, compact = false }: StatusPillProps) {
  const styles: Record<
    QualificationStatus,
    { bg: string; border: string; text: string; Icon: typeof CheckCircle2 }
  > = {
    green: {
      bg: 'bg-[#047857]/10',
      border: 'border-[#047857]/30',
      text: 'text-[#047857]',
      Icon: CheckCircle2,
    },
    ochre: {
      bg: 'bg-[#855C12]/10',
      border: 'border-[#855C12]/35',
      text: 'text-[#855C12]',
      Icon: AlertTriangle,
    },
    red: {
      bg: 'bg-[#B42318]/10',
      border: 'border-[#B42318]/30',
      text: 'text-[#B42318]',
      Icon: XCircle,
    },
  };

  const current = styles[status];
  const Icon = current.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 max-w-full rounded-full border font-medium leading-snug ${
        compact ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs'
      } ${current.bg} ${current.border} ${current.text}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
