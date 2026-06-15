import { useState } from 'react';
import {
  Card, Table, Button, Space, Tag, Modal, Form, Input, Select,
  Popconfirm, message, Tabs,
} from 'antd';
import {
  PlusOutlined, ReloadOutlined, EditOutlined, DeleteOutlined,
  UserOutlined, TeamOutlined, KeyOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '../../api/endpoints';
import type { User, Role } from '../../types';

const { Option } = Select;

function UsersTab() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form] = Form.useForm();

  const { data: users = [], isLoading, refetch } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.list().then(res => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: any) =>
      editingUser
        ? usersApi.update(editingUser.id, data)
        : usersApi.create(data),
    onSuccess: () => {
      message.success(editingUser ? '用户已更新' : '用户已创建');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setModalOpen(false); setEditingUser(null); form.resetFields();
    },
    onError: (err: any) => message.error(err.response?.data?.detail || '操作失败'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => usersApi.delete(id),
    onSuccess: () => {
      message.success('用户已删除');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => message.error(err.response?.data?.detail || '删除失败'),
  });

  const columns = [
    { title: '用户名', dataIndex: 'username', key: 'username' },
    { title: '显示名', dataIndex: 'display_name', key: 'display_name' },
    { title: '邮箱', dataIndex: 'email', key: 'email' },
    {
      title: '角色', dataIndex: 'role', key: 'role', width: 120,
      render: (r: string) => {
        const colors: Record<string, string> = { admin: 'red', operator: 'blue', viewer: 'green' };
        const labels: Record<string, string> = { admin: '管理员', operator: '操作员', viewer: '观察者' };
        return <Tag color={colors[r] || 'default'}>{labels[r] || r}</Tag>;
      },
    },
    {
      title: '状态', dataIndex: 'is_active', key: 'is_active', width: 80,
      render: (v: boolean) => <Tag color={v ? 'green' : 'red'}>{v ? '启用' : '禁用'}</Tag>,
    },
    {
      title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 160,
      render: (t: string) => t ? new Date(t).toLocaleString() : '-',
    },
    {
      title: '操作', key: 'actions', width: 160,
      render: (_: any, record: User) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => { setEditingUser(record); form.setFieldsValue(record); setModalOpen(true); }}>编辑</Button>
          {record.username !== 'admin' && (
            <Popconfirm title="确定删除？" onConfirm={() => deleteMutation.mutate(record.id)}>
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => refetch()}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditingUser(null); form.resetFields(); setModalOpen(true); }}>添加用户</Button>
        </Space>
      </div>
      <Table rowKey="id" columns={columns} dataSource={users} loading={isLoading} />
      <Modal
        title={editingUser ? '编辑用户' : '添加用户'}
        open={modalOpen}
        onOk={() => form.validateFields().then(v => createMutation.mutate(v))}
        onCancel={() => { setModalOpen(false); setEditingUser(null); form.resetFields(); }}
        confirmLoading={createMutation.isPending}
      >
        <Form form={form} layout="vertical" initialValues={{ role: 'viewer' }}>
          <Form.Item name="username" label="用户名" rules={[{ required: true }]}>
            <Input disabled={!!editingUser} />
          </Form.Item>
          <Form.Item name="email" label="邮箱" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
          {!editingUser && <Form.Item name="password" label="密码" rules={[{ required: true, min: 6 }]}><Input.Password /></Form.Item>}
          {editingUser && <Form.Item name="password" label="新密码（留空不修改）"><Input.Password /></Form.Item>}
          <Form.Item name="display_name" label="显示名"><Input /></Form.Item>
          <Form.Item name="role" label="角色">
            <Select>
              <Option value="admin">管理员</Option>
              <Option value="operator">操作员</Option>
              <Option value="viewer">观察者</Option>
            </Select>
          </Form.Item>
          <Form.Item name="is_active" label="状态" initialValue={true}>
            <Select><Option value={true}>启用</Option><Option value={false}>禁用</Option></Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function RolesTab() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const { data: roles = [], isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: () => usersApi.listRoles().then(res => res.data),
  });
  const { data: permissions = [] } = useQuery({
    queryKey: ['permissions'],
    queryFn: () => usersApi.listPermissions().then(res => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => usersApi.createRole(data),
    onSuccess: () => { message.success('角色已创建'); queryClient.invalidateQueries({ queryKey: ['roles'] }); setModalOpen(false); form.resetFields(); },
    onError: (err: any) => message.error(err.response?.data?.detail || '创建失败'),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => usersApi.deleteRole(id),
    onSuccess: () => { message.success('角色已删除'); queryClient.invalidateQueries({ queryKey: ['roles'] }); },
  });

  const roleColumns = [
    { title: '角色名', dataIndex: 'name', key: 'name' },
    { title: '显示名', dataIndex: 'display_name', key: 'display_name' },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
    { title: '操作', key: 'actions', width: 120,
      render: (_: any, record: Role) => (
        <Popconfirm title="确定删除？" onConfirm={() => deleteMutation.mutate(record.id)}>
          <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
        </Popconfirm>
      ),
    },
  ];
  const permColumns = [
    { title: '权限名', dataIndex: 'name', key: 'name' },
    { title: '资源', dataIndex: 'resource', key: 'resource', render: (r: string) => <Tag>{r}</Tag> },
    { title: '操作', dataIndex: 'action', key: 'action', render: (a: string) => { const colors: Record<string, string> = { create: 'blue', read: 'green', update: 'orange', delete: 'red' }; return <Tag color={colors[a]}>{a}</Tag>; } },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setModalOpen(true); }}>添加角色</Button>
      </div>
      <Card title={<span><TeamOutlined /> 角色列表</span>} style={{ marginBottom: 16 }}>
        <Table rowKey="id" columns={roleColumns} dataSource={roles} loading={isLoading} pagination={false} />
      </Card>
      <Card title={<span><KeyOutlined /> 权限列表</span>}>
        <Table rowKey="id" columns={permColumns} dataSource={permissions} loading={isLoading} pagination={false} />
      </Card>
      <Modal title="添加角色" open={modalOpen}
        onOk={() => form.validateFields().then(v => createMutation.mutate(v))}
        onCancel={() => { setModalOpen(false); form.resetFields(); }}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="角色名" rules={[{ required: true }]}><Input placeholder="如: operator" /></Form.Item>
          <Form.Item name="display_name" label="显示名" rules={[{ required: true }]}><Input placeholder="如: 运维操作员" /></Form.Item>
          <Form.Item name="description" label="描述"><Input.TextArea rows={3} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

import { SafetyCertificateOutlined } from '@ant-design/icons';

export default function PermissionsPage() {
  return (
    <div style={{ padding: 24 }}>
      <div style={{ marginBottom: 16 }}>
        <span style={{ fontSize: 18, fontWeight: 700 }}>
          <SafetyCertificateOutlined style={{ marginRight: 8 }} />
          权限管理
        </span>
      </div>
      <Tabs defaultActiveKey="users" items={[
        { key: 'users', label: <span><UserOutlined /> 用户管理</span>, children: <UsersTab /> },
        { key: 'roles', label: <span><TeamOutlined /> 角色 & 权限</span>, children: <RolesTab /> },
      ]} />
    </div>
  );
}
