import { useState, useEffect } from 'react';
import { Modal, Button, Space, Switch, Typography, message } from 'antd';
import { CopyOutlined, ExpandAltOutlined, CompressOutlined } from '@ant-design/icons';
import type { Alert } from '../../types';

const { Text } = Typography;

interface Props {
  alert: Alert | null;
  open: boolean;
  onClose: () => void;
}

const READONLY_FIELDS = ['id', 'fingerprint', 'last_received', 'created_at', 'updated_at'];

export default function ViewAlertModal({ alert, open, onClose }: Props) {
  const [enrichedOnly, setEnrichedOnly] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (open) {
      setEnrichedOnly(false);
      setCollapsed(false);
    }
  }, [open]);

  if (!alert) return null;

  const hasEnrichFields = alert.enrich_fields && Object.keys(alert.enrich_fields).length > 0;

  const displayData = (() => {
    if (enrichedOnly && hasEnrichFields) {
      return alert.enrich_fields;
    }
    const { notes, ...rest } = alert;
    return rest;
  })();

  const jsonStr = JSON.stringify(displayData, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonStr);
      message.success('已复制到剪贴板');
    } catch {
      message.error('复制失败');
    }
  };

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 16, fontWeight: 600 }}>告警载荷</span>
          <Text type="secondary" style={{ fontSize: 12 }}>{alert.name}</Text>
          <Space style={{ marginLeft: 'auto' }}>
            <span style={{ fontSize: 12, color: '#999' }}>
              <Switch size="small" checked={enrichedOnly} onChange={setEnrichedOnly} disabled={!hasEnrichFields} /> 仅富化字段
            </span>
            <Switch
              size="small"
              checked={collapsed}
              onChange={setCollapsed}
              checkedChildren={<CompressOutlined />}
              unCheckedChildren={<ExpandAltOutlined />}
            />
          </Space>
        </div>
      }
      open={open}
      onCancel={onClose}
      footer={
        <Space>
          <Button icon={<CopyOutlined />} onClick={handleCopy}>复制</Button>
          <Button onClick={onClose}>关闭</Button>
        </Space>
      }
      width={collapsed ? 560 : 960}
    >
      {/* Read-only fields legend */}
      <div style={{ marginBottom: 12, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          🔒 只读字段: {READONLY_FIELDS.join(', ')}
        </Text>
        {hasEnrichFields && (
          <Text type="secondary" style={{ fontSize: 12 }}>
            ✨ 富化字段: {Object.keys(alert.enrich_fields).join(', ')}
          </Text>
        )}
      </div>

      <pre style={{
        background: '#1e1e1e', color: '#d4d4d4',
        padding: collapsed ? '12px 20px' : 20, borderRadius: 8,
        fontSize: collapsed ? 12 : 15,
        maxHeight: collapsed ? 200 : 640,
        overflow: 'auto', whiteSpace: 'pre-wrap',
        wordBreak: 'break-all', lineHeight: collapsed ? 1.5 : 1.8,
        transition: 'all 0.2s',
      }}>
        {jsonStr}
      </pre>

      {/* Enriched fields highlight when in normal mode */}
      {!enrichedOnly && hasEnrichFields && (
        <div style={{ marginTop: 12 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            💡 提示: 开启"仅富化字段"可只查看被 AI/workflow 自动补充的字段
          </Text>
        </div>
      )}
    </Modal>
  );
}
