import { useState } from 'react';
import {
  Card, Table, Button, Space, Tag, Modal, Form, Input, Select,
  Popconfirm, message, Drawer, Descriptions,
} from 'antd';
import {
  PlusOutlined, ReloadOutlined, EditOutlined, DeleteOutlined,
  ApiOutlined, LinkOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { datasourcesApi } from '../../api/endpoints';
import type { DataSource } from '../../types';

const { Option } = Select;

const SOURCE_TYPES = [
  { value: 'alertmanager', label: 'AlertManager' },
  { value: 'prometheus', label: 'Prometheus' },
  { value: 'elasticsearch', label: 'Elasticsearch' },
  { value: 'webhook', label: 'Webhook' },
  { value: 'postgresql', label: 'PostgreSQL' },
  { value: 'redis', label: 'Redis' },
  { value: 'rabbitmq', label: 'RabbitMQ' },
  { value: 'kibana', label: 'Kibana' },
  { value: 'cloudwatch', label: 'CloudWatch' },
  { value: 'custom', label: '自定义' },
];

export default function DataSourcesPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<DataSource | null>(null);
  const [selectedSource, setSelectedSource] = useState<DataSource | null>(null);
  const [form] = Form.useForm();

  const { data: sources = [], isLoading, refetch } = useQuery({
    queryKey: ['datasources'],
    queryFn: () => datasourcesApi.list().then(res => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: Partial<DataSource>) =>
      editingSource
        ? datasourcesApi.update(editingSource.id, data)
        : datasourcesApi.create(data),
    onSuccess: () => {
      message.success(editingSource ? '数据源已更新' : '数据源已创建');
      queryClient.invalidateQueries({ queryKey: ['datasources'] });
      setModalOpen(false);
      setEditingSource(null);
      form.resetFields();
    },
    onError: (err: any) => message.error(err.response?.data?.detail || '操作失败'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => datasourcesApi.delete(id),
    onSuccess: () => {
      message.success('数据源已删除');
      queryClient.invalidateQueries({ queryKey: ['datasources'] });
    },
    onError: () => message.error('删除失败'),
  });

  const testMutation = useMutation({
    mutationFn: (id: number) => datasourcesApi.test(id),
    onSuccess: (res) => message.success(res.data.message),
    onError: () => message.error('连接测试失败'),
  });

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: DataSource) => (
        <a onClick={() => setSelectedSource(record)}>{name}</a>
      ),
    },
    {
      title: '类型',
      dataIndex: 'source_type',
      key: 'source_type',
      render: (t: string) => <Tag color="blue">{t}</Tag>,
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (d: string) => d || '-',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s: string) => {
        const color = s === 'connected' ? 'green' : s === 'error' ? 'red' : 'orange';
        const label = s === 'connected' ? '已连接' : s === 'error' ? '异常' : '未连接';
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: '启用',
      dataIndex: 'is_enabled',
      key: 'is_enabled',
      width: 80,
      render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? '是' : '否'}</Tag>,
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (t: string) => t ? new Date(t).toLocaleString() : '-',
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      render: (_: any, record: DataSource) => (
        <Space>
          <Button size="small" icon={<LinkOutlined />}
            onClick={() => testMutation.mutate(record.id)}>
            测试
          </Button>
          <Button size="small" icon={<EditOutlined />}
            onClick={() => {
              setEditingSource(record);
              setModalOpen(true);
              form.setFieldsValue(record);
            }}>
            编辑
          </Button>
          <Popconfirm
            title="确定删除？"
            onConfirm={() => deleteMutation.mutate(record.id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const handleSubmit = () => {
    form.validateFields().then(values => {
      createMutation.mutate(values);
    });
  };

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <span style={{ fontSize: 18, fontWeight: 700 }}>数据源管理</span>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => refetch()}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => {
            setEditingSource(null);
            form.resetFields();
            setModalOpen(true);
          }}>
            添加数据源
          </Button>
        </Space>
      </div>

      <Card>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={sources}
          loading={isLoading}
          pagination={false}
        />

        {sources.length === 0 && !isLoading && (
          <div style={{ textAlign: 'center', padding: 60, color: '#999' }}>
            <ApiOutlined style={{ fontSize: 48, marginBottom: 16 }} />
            <div>暂无数据源，点击"添加数据源"开始配置</div>
          </div>
        )}
      </Card>

      {/* Create/Edit Modal */}
      <Modal
        title={editingSource ? '编辑数据源' : '添加数据源'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => {
          setModalOpen(false);
          setEditingSource(null);
          form.resetFields();
        }}
        confirmLoading={createMutation.isPending}
        width={560}
      >
        <Form form={form} layout="vertical" initialValues={{ source_type: 'prometheus' }}>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input placeholder="数据源名称" />
          </Form.Item>
          <Form.Item name="source_type" label="类型" rules={[{ required: true }]}>
            <Select>
              {SOURCE_TYPES.map(t => (
                <Option key={t.value} value={t.value}>{t.label}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="数据源描述" />
          </Form.Item>
          <Form.Item name={['config', 'url']} label="连接地址">
            <Input placeholder="http://localhost:9090" />
          </Form.Item>
          <Form.Item name={['config', 'username']} label="用户名">
            <Input placeholder="可选" />
          </Form.Item>
          <Form.Item name={['config', 'password']} label="密码">
            <Input.Password placeholder="可选" />
          </Form.Item>
          <Form.Item name="is_enabled" label="启用" initialValue={true}>
            <Select>
              <Option value={true}>是</Option>
              <Option value={false}>否</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        title="数据源详情"
        open={!!selectedSource}
        onClose={() => setSelectedSource(null)}
        width={500}
      >
        {selectedSource && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="名称">{selectedSource.name}</Descriptions.Item>
            <Descriptions.Item label="类型">
              <Tag color="blue">{selectedSource.source_type}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="描述">{selectedSource.description || '-'}</Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={selectedSource.status === 'connected' ? 'green' : 'orange'}>
                {selectedSource.status}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="启用">
              {selectedSource.is_enabled ? '是' : '否'}
            </Descriptions.Item>
            <Descriptions.Item label="配置" span={2}>
              <pre style={{ fontSize: 12 }}>{JSON.stringify(selectedSource.config, null, 2)}</pre>
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </div>
  );
}
