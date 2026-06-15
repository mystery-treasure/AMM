import { useState, useEffect } from 'react';
import { Modal, Button, Tabs, DatePicker, Input, Space, Alert as AntAlert, Tag } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { Alert } from '../../types';
import { useDismissAlert, useBatchDismissAlerts, useRestoreAlert } from '../../hooks/useAlerts';

interface Props {
  alert: Alert | Alert[] | null;
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function DismissModal({ alert, open, onClose, onSuccess }: Props) {
  const [activeTab, setActiveTab] = useState<string>('forever');
  const [dismissUntil, setDismissUntil] = useState<dayjs.Dayjs | null>(null);
  const [reason, setReason] = useState('');
  const dismissMutation = useDismissAlert();
  const batchDismissMutation = useBatchDismissAlerts();
  const restoreMutation = useRestoreAlert();

  useEffect(() => {
    if (open) {
      setActiveTab('forever');
      setDismissUntil(null);
      setReason('');
    }
  }, [open]);

  if (!alert) return null;

  const alerts = Array.isArray(alert) ? alert : [alert];
  const isRestore = alerts.length === 1 && alerts[0].dismissed;
  const isBatch = alerts.length > 1;

  // "定时关闭" tab requires a date
  const isSubmitDisabled = !isRestore && activeTab === 'until' && !dismissUntil;

  const handleSubmit = async () => {
    if (isSubmitDisabled) return;
    const until = activeTab === 'until' && dismissUntil ? dismissUntil.toISOString() : null;

    if (isRestore) {
      try {
        await restoreMutation.mutateAsync({ fingerprint: alerts[0].fingerprint });
        onClose();
        onSuccess?.();
      } catch { /* error toast handled by hook */ }
      return;
    }

    if (isBatch) {
      batchDismissMutation.mutate({
        fingerprints: alerts.map(a => a.fingerprint),
        reason,
        dismissUntil: until,
      }, {
        onSuccess: () => { onClose(); onSuccess?.(); },
      });
    } else {
      dismissMutation.mutate({
        fingerprint: alerts[0].fingerprint,
        reason,
        dismissUntil: until,
      }, {
        onSuccess: () => { onClose(); onSuccess?.(); },
      });
    }
  };

  const tabItems = [
    { key: 'forever', label: '永久关闭' },
    { key: 'until', label: '定时关闭' },
  ];

  return (
    <Modal
      title={
        <Space>
          <ExclamationCircleOutlined style={{ color: '#fa8c16' }} />
          <span>{isRestore ? '恢复告警' : isBatch ? `批量关闭 ${alerts.length} 条告警` : '关闭告警'}</span>
        </Space>
      }
      open={open}
      onCancel={onClose}
      footer={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button
            type={isRestore ? 'default' : 'primary'}
            danger={!isRestore}
            loading={dismissMutation.isPending || batchDismissMutation.isPending || restoreMutation.isPending}
            disabled={isSubmitDisabled}
            onClick={handleSubmit}
          >
            {isRestore ? '恢复' : '确认关闭'}
          </Button>
        </Space>
      }
      width={520}
    >
      {isRestore ? (
        <AntAlert
          message="确认恢复操作？"
          description="该告警当前处于关闭状态，恢复后将重新出现在活跃告警列表中。"
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
        />
      ) : (
        <>
          {isBatch && (
            <AntAlert
              message={`将对 ${alerts.length} 条告警执行关闭操作`}
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}
          {!isBatch && (
            <div style={{ marginBottom: 12 }}>
              <Tag>{alerts[0].name}</Tag>
              <span style={{ color: '#999', fontSize: 12, marginLeft: 8 }}>{alerts[0].fingerprint}</span>
            </div>
          )}

          <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} style={{ marginBottom: 16 }} />

          {activeTab === 'until' && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8, fontWeight: 500, fontSize: 13 }}>关闭截止时间</div>
              <DatePicker
                showTime
                value={dismissUntil}
                onChange={setDismissUntil}
                placeholder="选择关闭截止时间"
                style={{ width: '100%' }}
                disabledDate={(d) => d && d.isBefore(dayjs(), 'day')}
              />
              {!dismissUntil && (
                <div style={{ color: '#ff4d4f', fontSize: 12, marginTop: 4 }}>请选择关闭截止时间</div>
              )}
            </div>
          )}

          <div>
            <div style={{ marginBottom: 8, fontWeight: 500, fontSize: 13 }}>关闭原因</div>
            <Input.TextArea
              rows={3}
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="输入关闭原因（可选）..."
            />
          </div>
        </>
      )}
    </Modal>
  );
}
