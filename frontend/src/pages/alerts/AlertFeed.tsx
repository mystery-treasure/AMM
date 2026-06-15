import { useState, useCallback, useMemo } from 'react';
import {
  Table, Card, Input, Button, Space, Tag, DatePicker,
  Popconfirm, Tooltip, Drawer, Descriptions, Typography, Empty, Statistic, Modal,
} from 'antd';
import {
  SearchOutlined, ReloadOutlined, ClearOutlined,
  ExclamationCircleOutlined, FilterOutlined,
  MinusCircleOutlined,
  ExpandAltOutlined, LinkOutlined, CodeOutlined, FormOutlined, DashboardOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { TableRowSelection } from 'antd/es/table/interface';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

import { useAlerts, useAlertFacets, useAlertStats, useDismissAlert, useBatchDismissAlerts, useUpdateAlertStatus, useAddAlertNote } from '../../hooks/useAlerts';
import SeverityTag, { severityColor } from '../../components/SeverityTag';
import StatusTag from '../../components/StatusTag';
import type { Alert, AlertQuery, Facet, AlertStatus, AlertSeverity } from '../../types';

dayjs.extend(relativeTime);

const { Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

/** 从 Prometheus URL 中提取 PromQL 表达式，构建 Grafana Explore 链接 */
function buildGrafanaUrl(promUrl: string): string | null {
  try {
    const u = new URL(promUrl);
    const expr = u.searchParams.get('g0.expr');
    if (!expr) return null;
    // Grafana v11+ Explore URL 使用 schemaVersion + panes
    const panes = {
      abc: {
        datasource: 'prometheus',
        queries: [{ refId: 'A', expr }],
        range: { from: 'now-1h', to: 'now' },
      },
    };
    return `https://grafana.kazelab.top/explore?schemaVersion=1&panes=${encodeURIComponent(JSON.stringify(panes))}`;
  } catch {
    return null;
  }
}

export default function AlertFeed() {
  const [query, setQuery] = useState<AlertQuery>({
    page: 1, page_size: 50, sort_by: 'last_received', sort_dir: 'desc',
  });
  const [searchText, setSearchText] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [drawerAlert, setDrawerAlert] = useState<Alert | null>(null);
  const [noteModal, setNoteModal] = useState<{ open: boolean; fingerprint: string }>({ open: false, fingerprint: '' });
  const [noteContent, setNoteContent] = useState('');
  const [payloadModal, setPayloadModal] = useState<Alert | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  // activeFilters: key=facetId, value=selected option values array
  // dismissed 默认只勾"活跃"（布尔值不能与普通多选同模型）
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({
    dismissed: ['false'],
  });
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);

  // Map our filter keys to query params
  const finalQuery = useMemo<AlertQuery>(() => ({
    ...query,
    search: searchText || undefined,
    severity: activeFilters['severity'] !== undefined ? activeFilters['severity'] : undefined,
    status: activeFilters['status'] !== undefined ? activeFilters['status'] : undefined,
    source: activeFilters['source'] !== undefined ? activeFilters['source'] : undefined,
    environment: activeFilters['environment'] !== undefined ? activeFilters['environment'] : undefined,
    service: activeFilters['service'] !== undefined ? activeFilters['service'] : undefined,
    dismissed: (
      activeFilters['dismissed'] === undefined ? undefined :
      activeFilters['dismissed'].length === 0 ? true :  // 活跃被取消 → 只看已关闭
      activeFilters['dismissed'].includes('true') && activeFilters['dismissed'].includes('false') ? undefined :
      activeFilters['dismissed'][0] === 'true'
    ),
    date_from: dateRange?.[0]?.toISOString(),
    date_to: dateRange?.[1]?.toISOString(),
  }), [query, searchText, activeFilters, dateRange]);

  const { data, isLoading, refetch } = useAlerts(finalQuery);
  const { data: facets } = useAlertFacets();
  const { data: stats } = useAlertStats();
  const dismissMutation = useDismissAlert();
  const batchDismissMutation = useBatchDismissAlerts();
  const updateStatusMutation = useUpdateAlertStatus();
  const addNoteMutation = useAddAlertNote();

  const alerts = data?.items || [];
  const total = data?.total || 0;

  // Toggle a facet value:
  // - 全选态: 点击 X → 排除 X（其余全部纳入 filter）
  // - 过滤态: 点击 X → 正常勾选/取消切换
  const toggleFacet = useCallback((facetId: string, value: string, allValues: string[]) => {
    setActiveFilters(prev => {
      const current = prev[facetId]; // undefined=全选态, []/[...]=过滤态
      if (current === undefined) {
        // 全选态 → 排除该项，把其余全部加入 filter
        const excluded = allValues.filter(v => v !== value);
        if (excluded.length === 0) return { ...prev, [facetId]: [] }; // 全部排除 = 无匹配
        return { ...prev, [facetId]: excluded };
      }
      // 过滤态 → 正常 toggle
      const next = current.includes(value)
        ? current.filter(v => v !== value)
        : [...current, value];
      const newFilters = { ...prev };
      if (next.length > 0) newFilters[facetId] = next;
      else newFilters[facetId] = []; // 全部取消 → 空数组，不回到全选
      return newFilters;
    });
    setQuery(prev => ({ ...prev, page: 1 }));
  }, []);

  // "Only" - exclusive select within THIS facet only (clears other values in same facet)
  const selectOnly = useCallback((facetId: string, value: string) => {
    setActiveFilters(prev => ({ ...prev, [facetId]: [value] }));
    setQuery(prev => ({ ...prev, page: 1 }));
  }, []);

  // "All" - clear this facet filter entirely (show all values for this facet)
  const selectAll = useCallback((facetId: string) => {
    setActiveFilters(prev => {
      const newFilters = { ...prev };
      delete newFilters[facetId];
      return newFilters;
    });
    setQuery(prev => ({ ...prev, page: 1 }));
  }, []);

  // "Clear" - deselect all values in this facet (set to empty, matching nothing)
  const clearFacet = useCallback((facetId: string) => {
    setActiveFilters(prev => ({ ...prev, [facetId]: [] }));
    setQuery(prev => ({ ...prev, page: 1 }));
  }, []);

  const clearFilters = useCallback(() => {
    setActiveFilters({ dismissed: ['false'] });
    setSearchText('');
    setDateRange(null);
    setQuery(prev => ({ ...prev, page: 1 }));
  }, []);

  // Expand row toggle
  const toggleExpand = useCallback((fingerprint: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(fingerprint)) next.delete(fingerprint);
      else next.add(fingerprint);
      return next;
    });
  }, []);

  // Row action column
  const actionColumn: ColumnsType<Alert>[0] = {
    title: '',
    key: 'rowActions',
    width: 200,
    fixed: 'right',
    render: (_: any, record: Alert) => (
      <div className="flex items-center gap-0" onClick={e => e.stopPropagation()}>
        <Tooltip title="View Alert Payload">
          <Button type="text" size="small" icon={<CodeOutlined />}
            onClick={() => setPayloadModal(record)} />
        </Tooltip>
        <Tooltip title={expandedRows.has(record.fingerprint) ? 'Collapse Row' : 'Expand Row'}>
          <Button type="text" size="small"
            icon={<ExpandAltOutlined style={{ color: expandedRows.has(record.fingerprint) ? '#fa8c16' : undefined }} />}
            onClick={() => toggleExpand(record.fingerprint)} />
        </Tooltip>
        {record.url && (
          <Tooltip title="Open in Prometheus">
            <Button type="text" size="small" icon={<LinkOutlined />}
              onClick={() => window.open(record.url, '_blank')} />
          </Tooltip>
        )}
        {record.url && buildGrafanaUrl(record.url) && (
          <Tooltip title="Open in Grafana Explore">
            <Button type="text" size="small" icon={<DashboardOutlined />}
              onClick={() => window.open(buildGrafanaUrl(record.url)!, '_blank')} />
          </Tooltip>
        )}
        <Tooltip title={record.notes?.length ? 'Edit Note' : 'Add Note'}>
          <Button type="text" size="small"
            icon={<FormOutlined style={{ color: record.notes?.length ? '#52c41a' : undefined }} />}
            onClick={() => { setNoteModal({ open: true, fingerprint: record.fingerprint }); setNoteContent(record.notes?.[0]?.content || ''); }} />
        </Tooltip>
      </div>
    ),
  };

  const columns: ColumnsType<Alert> = [
    {
      title: '',
      dataIndex: 'severity',
      key: 'severity_color',
      width: 48,
      render: (_: any, record: Alert) => (
        <div style={{ width: 4, height: 32, borderRadius: 2, backgroundColor: severityColor(record.severity), margin: '0 auto' }} />
      ),
    },
    {
      title: '告警名称', dataIndex: 'name', key: 'name', width: 280, ellipsis: true, sorter: true,
      render: (name: string, record: Alert) => <a onClick={() => setDrawerAlert(record)} style={{ fontWeight: 500 }}>{name}</a>,
    },
    {
      title: '严重程度', dataIndex: 'severity', key: 'severity_tag', width: 100, sorter: true,
      render: (s: AlertSeverity) => <SeverityTag severity={s} />,
    },
    {
      title: '状态', dataIndex: 'status', key: 'status_tag', width: 100, sorter: true,
      render: (s: AlertStatus) => <StatusTag status={s} />,
    },
    {
      title: '数据源', dataIndex: 'source', key: 'source', width: 110, sorter: true,
      render: (s: string) => <Tag>{s || '-'}</Tag>,
    },
    {
      title: '消息', dataIndex: 'message', key: 'message', ellipsis: true, width: 280,
      render: (msg: string) => msg ? <Text type="secondary" ellipsis={{ tooltip: msg }}>{msg}</Text> : '-',
    },
    {
      title: '环境', dataIndex: 'environment', key: 'environment', width: 90,
      render: (env: string) => env ? <Tag color="blue">{env}</Tag> : '-',
    },
    {
      title: '服务', dataIndex: 'service', key: 'service', width: 100, ellipsis: true,
      render: (svc: string) => svc || '-',
    },
    {
      title: '最后接收', dataIndex: 'last_received', key: 'last_received', width: 150, sorter: true,
      defaultSortOrder: 'descend',
      render: (t: string) => <Tooltip title={new Date(t).toLocaleString()}><Text type="secondary">{dayjs(t).fromNow()}</Text></Tooltip>,
    },
    actionColumn,
  ];

  const rowSelection: TableRowSelection<Alert> = {
    selectedRowKeys,
    onChange: (keys) => setSelectedRowKeys(keys as string[]),
    selections: [Table.SELECTION_ALL, Table.SELECTION_INVERT, Table.SELECTION_NONE],
  };

  const handleTableChange = (pagination: any, _filters: any, sorter: any) => {
    setQuery(prev => ({
      ...prev,
      page: pagination.current || 1,
      page_size: pagination.pageSize || 50,
      sort_by: sorter.field || 'last_received',
      sort_dir: sorter.order === 'ascend' ? 'asc' : 'desc',
    }));
  };

  const hasActiveFilters = !!(
    Object.keys(activeFilters).length > 0 || searchText || dateRange
  );

	  // --- FacetPanel with Only/All logic ---
	  // 核心规则:
	  // - 同类内: 无过滤=全选(全部✓) | 单选=排他 | 多选=OR叠加
	  // - 跨类: AND
	  // - Only: 把当前类其他全清掉，只看这一个
	  // - All:  当前类是唯一选中时出现，点后清空该类过滤 → 恢复全选状态
	  const FacetPanel = ({ facet }: { facet: Facet }) => {
	    if (!facet.options?.length) return null;
	    const selectedValues = activeFilters[facet.id]; // undefined=全选, []/[...]=过滤
	    // 无过滤 = 全选模式，全部视为勾选
	    const isAllMode = selectedValues === undefined;
	    const hasFilter = selectedValues !== undefined;
	    // 所有选项值，用于全选态排除
	    const allValues = facet.options.map(o => String(o.value));

	    return (
	      <div style={{ marginBottom: 12 }}>
	        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
	          <span style={{ fontSize: 12, fontWeight: 600, color: '#999', textTransform: 'uppercase' }}>{facet.name}</span>
	          <Space size={6}>
	            <span onClick={(e) => { e.stopPropagation(); selectAll(facet.id); }}
	              style={{
	                fontSize: 10, color: hasFilter ? '#fa8c16' : '#bbb',
	                cursor: hasFilter ? 'pointer' : 'default',
	                fontWeight: 600, userSelect: 'none',
	              }}
	            >All</span>
	            <span onClick={(e) => { e.stopPropagation(); clearFacet(facet.id); }}
	              style={{
	                fontSize: 10, color: '#999',
	                cursor: 'pointer',
	                fontWeight: 500, userSelect: 'none',
	              }}
	            >Clear</span>
	          </Space>
	        </div>
	        <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
	          {facet.options.map(opt => {
	            const valueStr = String(opt.value);
	            const isSelected = isAllMode || selectedValues?.includes(valueStr);
	            // 非全选模式下，该项是唯一选中 → 显示 All
	            const isExclusive = !isAllMode && selectedValues?.length === 1 && selectedValues?.includes(valueStr);

	            return (
	              <div
	                key={valueStr}
	                style={{
	                  display: 'flex', alignItems: 'center', height: 28,
	                  padding: '0 6px', borderRadius: 4, cursor: 'pointer',
	                  userSelect: 'none', fontSize: 13,
	                  transition: 'background 0.12s',
	                }}
	                onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#ffe7ba'; }}
	                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
	              >
	                {/* Checkbox / click area */}
	                <div
	                  onClick={() => toggleFacet(facet.id, valueStr, allValues)}
	                  style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, gap: 4 }}
	                >
	                  <span style={{
	                    display: 'inline-flex', width: 14, height: 14, borderRadius: 3,
	                    border: isSelected ? 'none' : '1px solid #d9d9d9',
	                    backgroundColor: isSelected ? '#fa8c16' : '#fff',
	                    alignItems: 'center', justifyContent: 'center',
	                    fontSize: 10, color: '#fff', flexShrink: 0,
	                  }}>
	                    {isSelected ? '✓' : ''}
	                  </span>
	                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#333' }}>
	                    {opt.label}
	                  </span>
	                </div>

				{/* Count → hover 换 Only (仅非唯一选中时忽略) */}
				<span
				  style={{ flexShrink: 0, fontSize: 11, color: '#999', minWidth: 36, textAlign: 'right', cursor: 'default' }}
				  onMouseEnter={e => {
					if (isExclusive) return;
					(e.currentTarget.firstChild as HTMLElement).style.display = 'none';
					(e.currentTarget.lastChild as HTMLElement).style.display = 'inline';
				  }}
				  onMouseLeave={e => {
					(e.currentTarget.firstChild as HTMLElement).style.display = 'inline';
					(e.currentTarget.lastChild as HTMLElement).style.display = 'none';
				  }}
				>
				  <span>{opt.count}</span>
				  {!isExclusive && (
					<span
					  onClick={(e) => { e.stopPropagation(); selectOnly(facet.id, valueStr); }}
					  style={{ color: '#fa8c16', cursor: 'pointer', fontWeight: 600, display: 'none' }}
					>Only</span>
				  )}
				</span>
	              </div>
	            );
	          })}
	        </div>
	      </div>
	    );
	  };

  // --- Expanded row render ---
  const expandedRowRender = (record: Alert) => (
    <div style={{ padding: '12px 16px 12px 60px', background: '#fafafa' }}>
      <Descriptions size="small" column={3} bordered>
        <Descriptions.Item label="描述" span={3}>{record.description || '-'}</Descriptions.Item>
        <Descriptions.Item label="指纹"><Text code>{record.fingerprint}</Text></Descriptions.Item>
        <Descriptions.Item label="负责人">{record.assignee || '-'}</Descriptions.Item>
        <Descriptions.Item label="URL">{record.url ? <a href={record.url} target="_blank">{record.url}</a> : '-'}</Descriptions.Item>
        {record.labels && Object.keys(record.labels).length > 0 && (
          <Descriptions.Item label="标签" span={3}>
            {Object.entries(record.labels).map(([k, v]) => <Tag key={k}>{k}: {v}</Tag>)}
          </Descriptions.Item>
        )}
        <Descriptions.Item label="备注" span={3}>
          {record.notes?.length ? record.notes.map(n => (
            <div key={n.id} style={{ fontSize: 12, marginBottom: 4 }}>
              <Text type="secondary">{n.author} · {dayjs(n.created_at).fromNow()}:</Text> {n.content}
            </div>
          )) : '-'}
        </Descriptions.Item>
      </Descriptions>
    </div>
  );

  return (
    <div style={{ padding: 0 }}>
      {/* Top bar */}
      <div style={{
        padding: '16px 24px', borderBottom: '1px solid #f0f0f0', background: '#fafafa',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
      }}>
        <Space size="middle">
          <span style={{ fontSize: 18, fontWeight: 700 }}>告警 Feed</span>
          {stats && (
            <Space size={16} style={{ marginLeft: 24 }}>
              <Statistic title="全部" value={stats.total} valueStyle={{ fontSize: 16, color: '#666' }} />
              <Statistic title="触发中" value={stats.firing} valueStyle={{ fontSize: 16, color: '#cf1322' }} prefix={<ExclamationCircleOutlined />} />
              <Statistic title="严重" value={stats.critical} valueStyle={{ fontSize: 16, color: '#d4380d' }} />
              <Statistic title="24h" value={stats.last_24h} valueStyle={{ fontSize: 16, color: '#1677ff' }} />
            </Space>
          )}
        </Space>
        <Space>
          <RangePicker showTime value={dateRange}
            onChange={(dates) => { setDateRange(dates as [dayjs.Dayjs, dayjs.Dayjs] | null); setQuery(prev => ({ ...prev, page: 1 })); }}
            allowClear placeholder={['开始时间', '结束时间']} style={{ width: 360 }} />
          <Input placeholder="搜索告警名称/消息/来源..." prefix={<SearchOutlined />}
            value={searchText} allowClear
            onChange={e => { setSearchText(e.target.value); setQuery(prev => ({ ...prev, page: 1 })); }}
            style={{ width: 280 }} />
          {hasActiveFilters && <Button icon={<ClearOutlined />} onClick={clearFilters}>清除过滤</Button>}
          <Button icon={<ReloadOutlined />} onClick={() => refetch()}>刷新</Button>
        </Space>
      </div>

      {/* Batch actions bar */}
      {selectedRowKeys.length > 0 && (
        <div style={{ padding: '8px 24px', background: '#e6f4ff', borderBottom: '1px solid #91caff', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontWeight: 500 }}>已选 {selectedRowKeys.length} 项</span>
          <Popconfirm title={`确认关闭 ${selectedRowKeys.length} 条告警？`}
            onConfirm={() => batchDismissMutation.mutate({ fingerprints: selectedRowKeys, reason: '' }, { onSuccess: () => setSelectedRowKeys([]) })}>
            <Button size="small" icon={<MinusCircleOutlined />}>批量关闭</Button>
          </Popconfirm>
          <Button size="small" onClick={() => setSelectedRowKeys([])}>取消选择</Button>
        </div>
      )}

      {/* Main content */}
      <div style={{ display: 'flex', height: 'calc(100vh - 240px)' }}>
        {/* Left facet panel */}
        <div style={{ width: 220, minWidth: 200, borderRight: '1px solid #f0f0f0', padding: '12px 14px', overflowY: 'auto', background: '#fafafa' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#999', textTransform: 'uppercase', letterSpacing: 1 }}>
              <FilterOutlined /> 过滤器
            </span>
            <span onClick={clearFilters}
              style={{
                fontSize: 10, color: '#999', cursor: 'pointer',
                fontWeight: 500, userSelect: 'none',
              }}
            >清除过滤</span>
          </div>
          {facets?.map(facet => <FacetPanel key={facet.id} facet={facet} />)}
          {(!facets || facets.length === 0) && <Text type="secondary" style={{ fontSize: 12 }}>暂无数据</Text>}
        </div>

        {/* Table */}
        <div style={{ flex: 1, overflow: 'auto', padding: 0 }}>
          <Table<Alert>
            rowKey="fingerprint"
            columns={columns}
            dataSource={alerts}
            loading={isLoading}
            rowSelection={rowSelection}
            onChange={handleTableChange}
            expandable={{
              expandedRowRender,
              expandedRowKeys: Array.from(expandedRows),
              onExpand: (expanded, record) => {
                setExpandedRows(prev => {
                  const next = new Set(prev);
                  if (expanded) next.add(record.fingerprint);
                  else next.delete(record.fingerprint);
                  return next;
                });
              },
              showExpandColumn: false,
            }}
            pagination={{
              current: query.page, pageSize: query.page_size, total: total,
              showSizeChanger: true, showQuickJumper: true,
              pageSizeOptions: ['20', '50', '100', '200'],
              showTotal: (t) => `共 ${t} 条告警`,
            }}
            scroll={{ x: 1500, y: 'calc(100vh - 400px)' }}
            size="middle"
            locale={{
              emptyText: (
                <Empty description={hasActiveFilters ? '没有匹配过滤条件的告警' : '暂无告警数据'} image={Empty.PRESENTED_IMAGE_SIMPLE}>
                  {hasActiveFilters && <Button type="primary" onClick={clearFilters}>清除过滤</Button>}
                </Empty>
              ),
            }}
            style={{ border: 'none' }}
          />
        </div>
      </div>

      {/* Alert detail drawer */}
      <Drawer title="告警详情" placement="right" width={560}
        open={!!drawerAlert} onClose={() => setDrawerAlert(null)}
        extra={drawerAlert && (
          <Space>
            {drawerAlert.status !== 'acknowledged' && (
              <Button onClick={() => updateStatusMutation.mutate({ fingerprint: drawerAlert.fingerprint, status: 'acknowledged' }, { onSuccess: () => refetch() })}>确认告警</Button>
            )}
            {drawerAlert.status !== 'resolved' && (
              <Button type="primary" style={{ backgroundColor: '#52c41a' }}
                onClick={() => updateStatusMutation.mutate({ fingerprint: drawerAlert.fingerprint, status: 'resolved' }, { onSuccess: () => refetch() })}>标记已解决</Button>
            )}
            {!drawerAlert.dismissed && (
              <Popconfirm title="关闭该告警？" onConfirm={() => dismissMutation.mutate({ fingerprint: drawerAlert.fingerprint }, { onSuccess: () => { setDrawerAlert(null); refetch(); } })}>
                <Button danger>关闭告警</Button>
              </Popconfirm>
            )}
          </Space>
        )}>
        {drawerAlert && (
          <>
            <Descriptions column={1} size="small" bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="名称"><Text strong>{drawerAlert.name}</Text></Descriptions.Item>
              <Descriptions.Item label="严重程度"><SeverityTag severity={drawerAlert.severity} /></Descriptions.Item>
              <Descriptions.Item label="状态"><StatusTag status={drawerAlert.status} /></Descriptions.Item>
              <Descriptions.Item label="数据源"><Tag>{drawerAlert.source || '-'}</Tag></Descriptions.Item>
              <Descriptions.Item label="环境">{drawerAlert.environment || '-'}</Descriptions.Item>
              <Descriptions.Item label="服务">{drawerAlert.service || '-'}</Descriptions.Item>
              <Descriptions.Item label="指纹"><Text code>{drawerAlert.fingerprint}</Text></Descriptions.Item>
              <Descriptions.Item label="是否关闭">{drawerAlert.dismissed ? <Tag color="orange">是</Tag> : <Tag color="green">否</Tag>}</Descriptions.Item>
              <Descriptions.Item label="最后接收">{new Date(drawerAlert.last_received).toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="消息" span={2}><Paragraph>{drawerAlert.message || '-'}</Paragraph></Descriptions.Item>
              <Descriptions.Item label="描述" span={2}><Paragraph>{drawerAlert.description || '-'}</Paragraph></Descriptions.Item>
              {drawerAlert.labels && Object.keys(drawerAlert.labels).length > 0 && (
                <Descriptions.Item label="标签" span={2}>
                  {Object.entries(drawerAlert.labels).map(([k, v]) => <Tag key={k}>{k}: {v}</Tag>)}
                </Descriptions.Item>
              )}
            </Descriptions>
            {drawerAlert.notes && drawerAlert.notes.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>备注历史</Text>
                {drawerAlert.notes.map((note) => (
                  <Card key={note.id} size="small" style={{ marginBottom: 8 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>{note.author} · {dayjs(note.created_at).fromNow()}</Text>
                    <Paragraph style={{ marginTop: 4, marginBottom: 0 }}>{note.content}</Paragraph>
                  </Card>
                ))}
              </div>
            )}
            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>添加备注</Text>
              <Input.TextArea rows={3} value={noteContent}
                onChange={e => setNoteContent(e.target.value)} placeholder="输入备注内容..." />
              <Button type="primary" size="small" style={{ marginTop: 8 }} disabled={!noteContent.trim()}
                onClick={() => {
                  if (drawerAlert) {
                    addNoteMutation.mutate({ fingerprint: drawerAlert.fingerprint, content: noteContent },
                      { onSuccess: () => { setNoteContent(''); refetch(); } });
                  }
                }}>添加</Button>
            </div>
          </>
        )}
      </Drawer>

      {/* Note drawer for table row actions */}
      <Drawer title="添加备注" open={noteModal.open}
        onClose={() => setNoteModal({ open: false, fingerprint: '' })} width={400}>
        <Input.TextArea rows={4} value={noteContent}
          onChange={e => setNoteContent(e.target.value)} placeholder="输入备注内容..." />
        <Button type="primary" style={{ marginTop: 12 }} disabled={!noteContent.trim()}
          onClick={() => {
            addNoteMutation.mutate({ fingerprint: noteModal.fingerprint, content: noteContent },
              { onSuccess: () => { setNoteModal({ open: false, fingerprint: '' }); setNoteContent(''); refetch(); } });
          }}>确认</Button>
      </Drawer>

      {/* Raw payload modal */}
      <Modal title="Alert Payload" open={!!payloadModal}
        onCancel={() => setPayloadModal(null)} footer={null} width={900}>
        {payloadModal && (
          <pre style={{
            background: '#1e1e1e', color: '#d4d4d4', padding: 20, borderRadius: 8,
            fontSize: 15, maxHeight: 640, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all',
          }}>
            {JSON.stringify(payloadModal, null, 2)}
          </pre>
        )}
      </Modal>
    </div>
  );
}
