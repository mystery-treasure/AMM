import {
  Card, Form, Input, InputNumber, Switch, Button, message,
  Tabs, Typography, Tag, Descriptions,
} from 'antd';
import {
  SaveOutlined, SettingOutlined,
  ExperimentOutlined, RobotOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation } from '@tanstack/react-query';
import { settingsApi } from '../../api/endpoints';

const { Text, Title } = Typography;

function GeneralSettings() {
  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get().then(res => res.data),
  });
  const [form] = Form.useForm();

  const updateMutation = useMutation({
    mutationFn: (updates: { key: string; value: any }[]) => settingsApi.update(updates),
    onSuccess: () => message.success('配置已保存'),
    onError: () => message.error('保存失败'),
  });

  const handleSave = () => {
    form.validateFields().then(values => {
      updateMutation.mutate(Object.entries(values).map(([key, value]) => ({ key, value })));
    });
  };

  return (
    <div style={{ maxWidth: 640 }}>
      <Form form={form} layout="vertical" initialValues={settings}>
        <Card type="inner" title="告警设置" style={{ marginBottom: 16 }}>
          <Form.Item name="alert_retention_days" label="告警数据保留天数">
            <InputNumber min={1} max={3650} style={{ width: 200 }} addonAfter="天" />
          </Form.Item>
          <Form.Item name="auto_refresh_interval" label="自动刷新间隔">
            <InputNumber min={5} max={300} style={{ width: 200 }} addonAfter="秒" />
          </Form.Item>
          <Form.Item name="max_alerts_per_page" label="每页最大告警数">
            <InputNumber min={20} max={1000} style={{ width: 200 }} />
          </Form.Item>
        </Card>
        <Card type="inner" title="Webhook 设置" style={{ marginBottom: 16 }}>
          <Form.Item name="enable_webhook" label="启用 Webhook" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="webhook_url" label="Webhook URL"><Input placeholder="https://hooks.example.com/alerts" /></Form.Item>
        </Card>
        <Card type="inner" title="通知设置" style={{ marginBottom: 16 }}>
          <Form.Item name="smtp_host" label="SMTP 服务器"><Input placeholder="smtp.example.com" /></Form.Item>
          <Form.Item name="smtp_port" label="SMTP 端口"><InputNumber min={1} max={65535} style={{ width: 200 }} /></Form.Item>
          <Form.Item name="smtp_user" label="SMTP 用户名"><Input /></Form.Item>
          <Form.Item name="smtp_password" label="SMTP 密码"><Input.Password /></Form.Item>
          <Form.Item name="smtp_from" label="发件人"><Input placeholder="no-reply@example.com" /></Form.Item>
        </Card>
        <Button type="primary" icon={<SaveOutlined />} size="large" onClick={handleSave} loading={updateMutation.isPending}>保存配置</Button>
      </Form>
    </div>
  );
}

function AgentSettings() {
  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get().then(res => res.data),
  });
  const [form] = Form.useForm();

  const updateMutation = useMutation({
    mutationFn: (updates: { key: string; value: any }[]) => settingsApi.update(updates),
    onSuccess: () => message.success('配置已保存'),
    onError: () => message.error('保存失败'),
  });

  const handleSave = () => {
    form.validateFields().then(values => {
      updateMutation.mutate(Object.entries(values).map(([key, value]) => ({ key, value })));
    });
  };

  return (
    <div style={{ maxWidth: 640 }}>
      <Card type="inner" style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 24 }}>
          <Title level={5} style={{ marginBottom: 4 }}><RobotOutlined /> Agent 接入配置</Title>
          <Text type="secondary">配置 AI Agent 接入信息，未来将通过 Agent 进行智能告警调度和处理。</Text>
        </div>
        <Form form={form} layout="vertical" initialValues={settings}>
          <Form.Item name="agent_api_key" label="Agent API Key">
            <Input.Password placeholder="sk-xxxxxxxxxxxxxxxx" />
          </Form.Item>
          <Form.Item name="agent_endpoint" label="Agent Endpoint">
            <Input placeholder="https://agent.example.com/api/v1" />
          </Form.Item>
        </Form>
        <Button type="primary" icon={<SaveOutlined />} size="large" onClick={handleSave} loading={updateMutation.isPending}>保存 Agent 配置</Button>
      </Card>

      <Card type="inner" title="Agent 状态">
        <Descriptions column={1} size="small">
          <Descriptions.Item label="连接状态">
            {settings?.agent_api_key
              ? <Tag color="green" icon={<CheckCircleOutlined />}>已配置</Tag>
              : <Tag color="orange">未配置</Tag>}
          </Descriptions.Item>
          <Descriptions.Item label="Endpoint">
            {settings?.agent_endpoint || <Text type="secondary">未设置</Text>}
          </Descriptions.Item>
          <Descriptions.Item label="API Key">
            {settings?.agent_api_key
              ? <Text type="secondary">{settings.agent_api_key.substring(0, 12)}...</Text>
              : <Text type="secondary">未设置</Text>}
          </Descriptions.Item>
        </Descriptions>
      </Card>
    </div>
  );
}

function SystemHealth() {
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: () => settingsApi.health().then(res => res.data),
    refetchInterval: 30000,
  });

  return (
    <div style={{ maxWidth: 480 }}>
      <Card>
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="系统状态">
            {health?.status === 'ok' ? <Tag color="green">运行中</Tag> : <Tag color="red">异常</Tag>}
          </Descriptions.Item>
          <Descriptions.Item label="数据库">
            <Tag color={health?.database === 'healthy' ? 'green' : 'red'}>
              {health?.database === 'healthy' ? '正常' : '异常'}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="版本">{health?.version || '-'}</Descriptions.Item>
        </Descriptions>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <div style={{ padding: 24 }}>
      <div style={{ marginBottom: 16 }}>
        <span style={{ fontSize: 18, fontWeight: 700 }}>
          <SettingOutlined style={{ marginRight: 8 }} />
          系统配置
        </span>
      </div>
      <Card>
        <Tabs defaultActiveKey="general" items={[
          { key: 'general', label: <span><SettingOutlined /> 常规设置</span>, children: <GeneralSettings /> },
          { key: 'agent', label: <span><RobotOutlined /> Agent 配置</span>, children: <AgentSettings /> },
          { key: 'health', label: <span><ExperimentOutlined /> 系统状态</span>, children: <SystemHealth /> },
        ]} />
      </Card>
    </div>
  );
}
