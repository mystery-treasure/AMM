import { Tag } from 'antd';
import type { AlertSeverity } from '../types';

const severityConfig: Record<AlertSeverity, { color: string; label: string }> = {
  critical: { color: '#cf1322', label: '严重' },
  high: { color: '#d4380d', label: '高危' },
  warning: { color: '#d48806', label: '警告' },
  info: { color: '#1677ff', label: '信息' },
  low: { color: '#52c41a', label: '低' },
};

export default function SeverityTag({ severity }: { severity: AlertSeverity }) {
  const config = severityConfig[severity] || { color: '#999', label: severity };
  return <Tag color={config.color}>{config.label}</Tag>;
}

export function severityColor(severity: AlertSeverity): string {
  return severityConfig[severity]?.color || '#999';
}
