import { useState } from 'react';
import { Layout, Menu, Button, Avatar, Dropdown } from 'antd';
import {
  BellOutlined,
  DatabaseOutlined,
  SettingOutlined,
  SafetyCertificateOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  LogoutOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const { Header, Sider, Content } = Layout;

// 专业 SRE 风格 - 参考 Grafana 配色
const SB_BG = '#181b24';
const SB_HOVER = '#232738';
const SB_SELECTED = '#2a2f3f';
const SB_ACCENT = '#cc7d3c';
const SB_TEXT = '#9da0ab';
const SB_TEXT_ON = '#e4e5e8';

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const menuItems = [
    { key: '/alerts', icon: <BellOutlined />, label: '告警 Feed' },
    { key: '/datasources', icon: <DatabaseOutlined />, label: '数据源' },
    { key: '/permissions', icon: <SafetyCertificateOutlined />, label: '权限管理' },
    { key: '/settings', icon: <SettingOutlined />, label: '系统配置' },
  ];

  const userMenuItems = [
    { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true,
      onClick: () => { logout(); navigate('/login'); },
    },
  ];

  const selectedKey = (() => {
    const p = location.pathname;
    if (p.startsWith('/alerts')) return '/alerts';
    if (p.startsWith('/datasources')) return '/datasources';
    if (p.startsWith('/permissions')) return '/permissions';
    if (p.startsWith('/settings')) return '/settings';
    return '/alerts';
  })();

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <style>{`
        .am-sider .ant-menu {
          background: transparent !important;
          border-inline-end: none !important;
          margin-top: 8px;
        }
        .am-sider .ant-menu-item {
          color: ${SB_TEXT} !important;
          margin: 2px 8px !important;
          border-radius: 6px !important;
          width: auto !important;
          padding-left: 16px !important;
          height: 38px !important;
          line-height: 38px !important;
          font-size: 13px;
          transition: all 0.15s;
        }
        .am-sider .ant-menu-item:hover {
          color: ${SB_TEXT_ON} !important;
          background: ${SB_HOVER} !important;
        }
        .am-sider .ant-menu-item-selected {
          background: ${SB_SELECTED} !important;
          color: ${SB_TEXT_ON} !important;
          font-weight: 500;
        }
        .am-sider .ant-menu-item-selected::after {
          display: none;
        }
        .am-sider .ant-menu-item .anticon {
          font-size: 15px;
          opacity: 0.85;
        }
        .am-sider .ant-menu-item-selected .anticon {
          opacity: 1;
        }
        .am-sider.ant-layout-sider-collapsed .ant-menu-item {
          padding-left: 0 !important;
          padding-inline: 0 !important;
        }
      `}</style>

      <Sider
        className="am-sider"
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={220}
        style={{
          overflow: 'auto',
          height: '100vh',
          position: 'fixed',
          left: 0, top: 0, bottom: 0,
          zIndex: 10,
          background: SB_BG,
        }}
      >
        {/* Logo */}
        <div style={{
          height: 56, display: 'flex', alignItems: 'center',
          justifyContent: 'center', gap: collapsed ? 0 : 10,
          color: SB_TEXT_ON, fontSize: collapsed ? 18 : 15,
          fontWeight: 600, letterSpacing: 0.3,
          borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}>
          <span style={{
            display: 'inline-flex', width: 28, height: 28,
            borderRadius: 6, background: SB_ACCENT,
            alignItems: 'center', justifyContent: 'center',
            fontSize: 14, fontWeight: 700, color: '#fff', flexShrink: 0,
          }}>
            AM
          </span>
          {!collapsed && 'AM Manager'}
        </div>

        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>

      <Layout style={{
        marginLeft: collapsed ? 80 : 220,
        transition: 'margin-left 0.2s',
      }}>
        <Header style={{
          padding: '0 24px', background: '#fff',
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #e8eaed',
          position: 'sticky', top: 0, zIndex: 9,
          height: 48, lineHeight: '48px',
        }}>
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ color: '#5f6368', fontSize: 13 }}>
              {user?.display_name || user?.username || ''}
            </span>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Avatar size={30} icon={<UserOutlined />}
                style={{ backgroundColor: '#5f6368', cursor: 'pointer' }} />
            </Dropdown>
          </div>
        </Header>

        <Content style={{
          margin: 0, padding: 0, minHeight: 280,
          background: '#f5f6f8',
        }}>
          <div style={{ minHeight: 'calc(100vh - 48px)' }}>
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}
