import { useState, useEffect } from 'react';
import { Modal, Button, Select, Input, Space, Tag } from 'antd';
import {
  CheckCircleOutlined, PauseCircleOutlined,
  StopOutlined, ClockCircleOutlined,
} from '@ant-design/icons';
import type { Alert, AlertStatus } from '../../types';
import StatusTag from '../StatusTag';
import { useUpdateAlertStatus, useBatchUpdateAlertStatus } from '../../hooks/useAlerts';

interface Props {
  alert: Alert | Alert[] | null;
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const statusOptions: { value: AlertStatus; label: string; icon: React.ReactNode; color: string }[] = [
  { value: 'firing', label: '触发中', icon: <CheckCircleOutlined />, color: '#cf1322' },
  { value: 'acknowledged', label: '已确认', icon: <PauseCircleOutlined />, color: '#d48806' },
  { value: 'resolved', label: '已解决', icon: <CheckCircleOutlined />, color: '#52c41a' },
  { value: 'suppressed', label: '已静默', icon: <StopOutlined />, color: '#722ed1' },
  { value: 'pending', label: '待处理', icon: <ClockCircleOutlined />, color: '#999' },
];

export default function ChangeStatusModal({ alert, open, onClose, onSuccess }: Props) {
  const [selectedStatus, setSelectedStatus] = useState<AlertStatus | null>(null);
  const [note, setNote] = useState('');
  const updateMutation = useUpdateAlertStatus();
  const batchUpdateMutation = useBatchUpdateAlertStatus();

  useEffect(() => {
    if (open) {
      setSelectedStatus(null);
      setNote('');
    }
  }, [open]);

  if (!alert) return null;

  const alerts = Array.isArray(alert) ? alert : [alert];
  const isBatch = alerts.length > 1;

  const handleSubmit = () => {
    if (!selectedStatus) return;

    if (isBatch) {
      batchUpdateMutation.mutate({
        fingerprints: alerts.map(a => a.fingerprint),
        status: selectedStatus,
        note: note || undefined,
      }, { onSuccess: () => { onClose(); onSuccess?.(); } });
    } else {
      updateMutation.mutate({
        fingerprint: alerts[0].fingerprint,
        status: selectedStatus,
        note: note || undefined,
      }, { onSuccess: () => { onClose(); onSuccess?.(); } });
    }
  };

  // Filter out current status for single alert
  const availableStatuses = isBatch
    ? statusOptions
    : statusOptions.filter(s => s.value !== alerts[0].status);

  return (
    <Modal
      title={`更改${isBatch ? ` ${alerts.length} 条` : ''}告警状态`}
      open={open}
      onCancel={onClose}
      footer={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button
            type="primary"
            loading={updateMutation.isPending || batchUpdateMutation.isPending}
            disabled={!selectedStatus}
            onClick={handleSubmit}
          >
            确认更改
          </Button>
        </Space>
      }
      width={480}
    >
      {!isBatch && (
        <div style={{ marginBottom: 16 }}>
          <Tag>{alerts[0].name}</Tag>
          <span style={{ color: '#999', marginLeft: 8 }}>当前状态：<StatusTag status={alerts[0].status} /></span>
        </div>
      )}

      <div style={{ marginBottom: 20 }}>
        <div style={{ marginBottom: 8, fontWeight: 500, fontSize: 13 }}>新状态</div>
        <Select
          style={{ width: '100%' }}
          placeholder="选择新状态"
          value={selectedStatus}
          onChange={setSelectedStatus}
          options={availableStatuses.map(s => ({
            value: s.value,
            label: (
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: s.color }}>{s.icon}</span>
                <span>{s.label}</span>
              </span>
            ),
          }))}
        />
      </div>

      <div>
        <div style={{ marginBottom: 8, fontWeight: 500, fontSize: 13 }}>备注（可选）</div>
        <Input.TextArea
          rows={3}
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="添加状态变更说明..."
        />
      </div>
    </Modal>
  );
}
