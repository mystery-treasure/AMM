import { Button, Dropdown, Tooltip } from 'antd';
import {
  MoreOutlined, PlayCircleOutlined, FormOutlined,
  ExpandAltOutlined, WarningOutlined, LinkOutlined,
  CodeOutlined, CheckCircleOutlined,
  UndoOutlined, MinusCircleOutlined,
} from '@ant-design/icons';
import type { Alert } from '../../types';

interface Props {
  alert: Alert;
  expanded: boolean;
  onViewPayload: (alert: Alert) => void;
  onToggleExpand: (fingerprint: string) => void;
  onDismiss: (alert: Alert) => void;
  onChangeStatus: (alert: Alert) => void;
  onAddNote: (alert: Alert) => void;
  onRunWorkflow: (alert: Alert) => void;
}

/** AlertManager 外部地址（从 .env 读取，无配置则隐藏按钮） */
const AM_BASE_URL = import.meta.env.VITE_AM_URL || '';

/** 构建 AlertManager UI 直链 */
function buildAmUrl(alert: Alert): string {
  const parts = [`alertname="${alert.name}"`];
  for (const [k, v] of Object.entries(alert.labels || {})) {
    if (k !== 'alertname') parts.push(`${k}="${v}"`);
  }
  const filter = `{${parts.join(', ')}}`;
  const amActive = alert.status === 'firing' || alert.status === 'pending';
  return `${AM_BASE_URL}/#/alerts?silenced=${alert.silenced || false}&inhibited=${alert.inhibited || false}&muted=${alert.muted || false}&active=${amActive}&filter=${encodeURIComponent(filter)}`;
}

export default function AlertMenu({
  alert, expanded, onViewPayload, onToggleExpand,
  onDismiss, onChangeStatus, onAddNote, onRunWorkflow,
}: Props) {
  const amUrl = buildAmUrl(alert);

  const menuItems = [
    {
      key: 'changeStatus',
      icon: <CheckCircleOutlined />,
      label: '更改状态 (Change Status)',
      onClick: () => onChangeStatus(alert),
    },
    {
      key: 'dismiss',
      icon: alert.dismissed ? <UndoOutlined /> : <MinusCircleOutlined />,
      label: alert.dismissed ? '恢复告警 (Restore)' : '关闭告警 (Dismiss)',
      danger: !alert.dismissed,
      onClick: () => onDismiss(alert),
    },
    { type: 'divider' as const },
    {
      key: 'runWorkflow',
      icon: <PlayCircleOutlined />,
      label: 'Run Workflow',
      onClick: () => onRunWorkflow(alert),
    },
  ];

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0 }}>
      {/* Quick actions */}
      <Tooltip title="查看告警载荷">
        <Button type="text" size="small" icon={<CodeOutlined />}
          onClick={e => { e.stopPropagation(); onViewPayload(alert); }} />
      </Tooltip>
      <Tooltip title={expanded ? '折叠行' : '展开行'}>
        <Button type="text" size="small"
          icon={<ExpandAltOutlined style={{ color: expanded ? '#fa8c16' : undefined }} />}
          onClick={e => { e.stopPropagation(); onToggleExpand(alert.fingerprint); }} />
      </Tooltip>
      {alert.url && (
        <Tooltip title="打开原始链接">
          <Button type="text" size="small" icon={<LinkOutlined />}
            onClick={e => { e.stopPropagation(); window.open(alert.url, '_blank'); }} />
        </Tooltip>
      )}
      {AM_BASE_URL && (
        <Tooltip title="在 AlertManager 中查看">
          <Button type="text" size="small" icon={<WarningOutlined />}
            onClick={e => { e.stopPropagation(); window.open(amUrl, '_blank'); }} />
        </Tooltip>
      )}
      <Tooltip title={alert.notes?.length ? '编辑备注' : '添加备注'}>
        <Button type="text" size="small"
          icon={<FormOutlined style={{ color: alert.notes?.length ? '#52c41a' : undefined }} />}
          onClick={e => { e.stopPropagation(); onAddNote(alert); }} />
      </Tooltip>
      {/* Dropdown menu */}
      <Dropdown menu={{ items: menuItems, onClick: e => e.domEvent.stopPropagation() }} trigger={['click']} placement="bottomRight">
        <Button type="text" size="small" icon={<MoreOutlined />}
          onClick={e => e.stopPropagation()} />
      </Dropdown>
    </div>
  );
}
