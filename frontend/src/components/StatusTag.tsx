import { Tag } from 'antd';
import type { AlertStatus } from '../types';

const statusConfig: Record<AlertStatus, { color: string; label: string }> = {
  firing: { color: 'red', label: '触发中' },
  acknowledged: { color: 'orange', label: '已确认' },
  resolved: { color: 'green', label: '已解决' },
  suppressed: { color: 'purple', label: '已静默' },
  pending: { color: 'default', label: '待处理' },
};

export default function StatusTag({ status }: { status: AlertStatus }) {
  const config = statusConfig[status] || { color: 'default', label: status };
  return <Tag color={config.color}>{config.label}</Tag>;
}
