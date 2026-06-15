import { Button, Space } from 'antd';
import { MinusCircleOutlined, CheckCircleOutlined, PlayCircleOutlined, ClearOutlined } from '@ant-design/icons';

interface Props {
  selectedCount: number;
  onDismiss: () => void;
  onChangeStatus: () => void;
  onRunWorkflow: () => void;
  onClear: () => void;
}

export default function BatchActions({
  selectedCount, onDismiss, onChangeStatus, onRunWorkflow, onClear,
}: Props) {
  return (
    <div style={{
      padding: '8px 24px', background: '#e6f4ff', borderBottom: '1px solid #91caff',
      display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
    }}>
      <span style={{ fontWeight: 600, color: '#1677ff', fontSize: 13 }}>
        已选 {selectedCount} 条告警
      </span>

      <div style={{ flex: 1 }} />

      <Space size={8}>
        <Button
          size="small"
          icon={<CheckCircleOutlined />}
          onClick={onChangeStatus}
        >
          更改状态
        </Button>
        <Button
          size="small"
          danger
          icon={<MinusCircleOutlined />}
          onClick={onDismiss}
        >
          关闭告警
        </Button>
        <Button
          size="small"
          icon={<PlayCircleOutlined />}
          onClick={onRunWorkflow}
        >
          Run Workflow
        </Button>
        <Button
          size="small"
          icon={<ClearOutlined />}
          onClick={onClear}
        >
          取消选择
        </Button>
      </Space>
    </div>
  );
}
