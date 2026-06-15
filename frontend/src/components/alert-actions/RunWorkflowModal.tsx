import { useState, useEffect } from 'react';
import { Modal, Button, Select, Input, Space, Tag, Divider, Typography } from 'antd';
import { PlayCircleOutlined, ThunderboltOutlined, ApiOutlined, CheckCircleOutlined } from '@ant-design/icons';
import type { Alert } from '../../types';
import { useRunWorkflow } from '../../hooks/useAlerts';

const { Text, Paragraph } = Typography;

interface Props {
  alert: Alert | Alert[] | null;
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

/** 内置工作流模板 */
const BUILTIN_WORKFLOWS = [
  {
    id: 'ack_and_enrich',
    name: '确认并富化',
    description: '自动确认告警 + 调用 AI 补充上下文信息',
    icon: <ThunderboltOutlined />,
    webhookUrl: '',
  },
  {
    id: 'notify_dingtalk',
    name: '钉钉通知',
    description: '通过 Webhook 发送钉钉告警通知',
    icon: <ApiOutlined />,
    webhookUrl: '',
  },
  {
    id: 'notify_feishu',
    name: '飞书通知',
    description: '通过 Webhook 发送飞书告警通知',
    icon: <ApiOutlined />,
    webhookUrl: '',
  },
  {
    id: 'restart_service',
    name: '重启服务',
    description: 'SSH 到目标主机执行 systemctl restart',
    icon: <PlayCircleOutlined />,
    webhookUrl: '',
  },
  {
    id: 'scale_up',
    name: '扩容',
    description: '自动扩容目标服务实例数量',
    icon: <PlayCircleOutlined />,
    webhookUrl: '',
  },
  {
    id: 'rollback',
    name: '回滚',
    description: '回滚最近一次部署',
    icon: <PlayCircleOutlined />,
    webhookUrl: '',
  },
];

export default function RunWorkflowModal({ alert, open, onClose, onSuccess }: Props) {
  const [selectedWorkflow, setSelectedWorkflow] = useState<string>('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [note, setNote] = useState('');
  const [showCustomUrl, setShowCustomUrl] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

  const runWorkflowMutation = useRunWorkflow();

  useEffect(() => {
    if (open) {
      setSelectedWorkflow('');
      setWebhookUrl('');
      setNote('');
      setShowCustomUrl(false);
      setCompletedCount(0);
    }
  }, [open]);

  if (!alert) return null;

  const alerts = Array.isArray(alert) ? alert : [alert];

  const selectedWf = BUILTIN_WORKFLOWS.find(w => w.id === selectedWorkflow);

  const handleRun = async () => {
    if (!selectedWorkflow) return;

    const total = alerts.length;
    const workflowName = selectedWf?.name || selectedWorkflow;

    if (total === 1) {
      await runWorkflowMutation.mutateAsync({
        fingerprint: alerts[0].fingerprint,
        workflowName,
        webhookUrl: showCustomUrl ? webhookUrl : undefined,
        inputs: { note },
      });
      onClose();
      onSuccess?.();
      return;
    }

    // Batch: fire all, track completions
    const promises = alerts.map(a =>
      runWorkflowMutation.mutateAsync({
        fingerprint: a.fingerprint,
        workflowName,
        webhookUrl: showCustomUrl ? webhookUrl : undefined,
        inputs: { note },
      }).then(() => {
        setCompletedCount(prev => prev + 1);
      }).catch(() => {
        setCompletedCount(prev => prev + 1);
      })
    );

    await Promise.allSettled(promises);
    setTimeout(() => { onClose(); onSuccess?.(); }, 800);
  };

  const workflowOptions = BUILTIN_WORKFLOWS.map(w => ({
    value: w.id,
    label: (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ color: '#1677ff' }}>{w.icon}</span>
        <div>
          <div style={{ fontWeight: 500 }}>{w.name}</div>
          <div style={{ fontSize: 11, color: '#999' }}>{w.description}</div>
        </div>
      </div>
    ),
  }));

  return (
    <Modal
      title={
        <Space>
          <PlayCircleOutlined style={{ color: '#1677ff' }} />
          <span>Run Workflow{alerts.length > 1 ? ` (${alerts.length} 条)` : ''}</span>
        </Space>
      }
      open={open}
      onCancel={onClose}
      footer={
        <Space>
          <Button onClick={onClose}>取消</Button>
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            loading={runWorkflowMutation.isPending || (alerts.length > 1 && completedCount > 0 && completedCount < alerts.length)}
            disabled={!selectedWorkflow}
            onClick={handleRun}
          >
            Run
          </Button>
        </Space>
      }
      width={520}
    >
      {alerts.length === 1 && (
        <div style={{ marginBottom: 16 }}>
          <Tag color="blue">{alerts[0].name}</Tag>
          <Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>{alerts[0].fingerprint}</Text>
        </div>
      )}

      {alerts.length > 1 && (
        <div style={{ marginBottom: 16 }}>
          <Text type="secondary">将对 {alerts.length} 条选中的告警依次执行工作流</Text>
          {(completedCount > 0 && completedCount < alerts.length) && (
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircleOutlined style={{ color: '#52c41a' }} />
              <Text style={{ color: '#52c41a', fontSize: 12 }}>
                已完成 {completedCount}/{alerts.length}
              </Text>
            </div>
          )}
        </div>
      )}

      <div style={{ marginBottom: 20 }}>
        <div style={{ marginBottom: 8, fontWeight: 500, fontSize: 13 }}>选择工作流</div>
        <Select
          style={{ width: '100%' }}
          placeholder="选择要执行的工作流..."
          value={selectedWorkflow}
          onChange={setSelectedWorkflow}
          options={workflowOptions}
          optionLabelProp="label"
        />
      </div>

      {selectedWf && (
        <div style={{ marginBottom: 16, padding: 12, background: '#f0f5ff', borderRadius: 6, border: '1px solid #d6e4ff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ color: '#1677ff' }}>{selectedWf.icon}</span>
            <Text strong>{selectedWf.name}</Text>
          </div>
          <Paragraph style={{ marginBottom: 8, fontSize: 12, color: '#666' }}>{selectedWf.description}</Paragraph>
        </div>
      )}

      <Divider style={{ margin: '12px 0' }} />

      <div style={{ marginBottom: 16 }}>
        <Button
          type="link"
          size="small"
          onClick={() => setShowCustomUrl(!showCustomUrl)}
          style={{ padding: 0 }}
        >
          {showCustomUrl ? '隐藏' : '自定义 Webhook URL'}
        </Button>
        {showCustomUrl && (
          <Input
            style={{ marginTop: 8 }}
            placeholder="输入自定义 Webhook URL（留空使用默认配置）"
            value={webhookUrl}
            onChange={e => setWebhookUrl(e.target.value)}
          />
        )}
      </div>

      <div>
        <div style={{ marginBottom: 8, fontWeight: 500, fontSize: 13 }}>附注（可选）</div>
        <Input.TextArea
          rows={2}
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="传入工作流的额外上下文信息..."
        />
      </div>
    </Modal>
  );
}
