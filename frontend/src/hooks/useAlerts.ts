import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { alertsApi, workflowsApi } from '../api/endpoints';
import type { AlertQuery } from '../types';
import { message } from 'antd';

export function useAlerts(query: AlertQuery) {
  return useQuery({
    queryKey: ['alerts', query],
    queryFn: () => alertsApi.query(query).then(res => res.data),
    placeholderData: (prev) => prev,
    refetchInterval: 15000,
    refetchOnMount: true,
  });
}

export function useAlertFacets() {
  return useQuery({
    queryKey: ['alert-facets'],
    queryFn: () => alertsApi.getFacets().then(res => res.data),
    staleTime: 15000,
    refetchInterval: 30000,
    refetchOnMount: true,
  });
}

export function useAlertStats() {
  return useQuery({
    queryKey: ['alert-stats'],
    queryFn: () => alertsApi.getStats().then(res => res.data),
    staleTime: 15000,
    refetchInterval: 15000,
    refetchOnMount: true,
  });
}

export function useDismissAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fingerprint, reason, dismissUntil }: { fingerprint: string; reason?: string; dismissUntil?: string | null }) =>
      alertsApi.dismiss(fingerprint, reason || '', dismissUntil ?? null),
    onSuccess: () => {
      message.success('告警已关闭');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['alert-facets'] });
      queryClient.invalidateQueries({ queryKey: ['alert-stats'] });
    },
    onError: () => message.error('关闭失败'),
  });
}

export function useRestoreAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fingerprint }: { fingerprint: string }) =>
      alertsApi.restore(fingerprint),
    onSuccess: () => {
      message.success('告警已恢复');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['alert-facets'] });
      queryClient.invalidateQueries({ queryKey: ['alert-stats'] });
    },
    onError: () => message.error('恢复失败'),
  });
}

export function useBatchDismissAlerts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fingerprints, reason, dismissUntil }: { fingerprints: string[]; reason?: string; dismissUntil?: string | null }) =>
      alertsApi.batchDismiss(fingerprints, reason || '', dismissUntil ?? null),
    onSuccess: () => {
      message.success('批量关闭成功');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['alert-facets'] });
      queryClient.invalidateQueries({ queryKey: ['alert-stats'] });
    },
    onError: () => message.error('操作失败'),
  });
}

export function useUpdateAlertStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fingerprint, status, note }: { fingerprint: string; status: string; note?: string }) =>
      alertsApi.updateStatus(fingerprint, status, note || ''),
    onSuccess: () => {
      message.success('状态已更新');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['alert-facets'] });
    },
    onError: () => message.error('操作失败'),
  });
}

export function useBatchUpdateAlertStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fingerprints, status, note }: { fingerprints: string[]; status: string; note?: string }) =>
      alertsApi.batchUpdateStatus(fingerprints, status, note || ''),
    onSuccess: () => {
      message.success('批量状态更新成功');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['alert-facets'] });
      queryClient.invalidateQueries({ queryKey: ['alert-stats'] });
    },
    onError: () => message.error('操作失败'),
  });
}

export function useAddAlertNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fingerprint, content }: { fingerprint: string; content: string }) =>
      alertsApi.addNote(fingerprint, content),
    onSuccess: () => {
      message.success('备注已添加');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
    onError: () => message.error('添加备注失败'),
  });
}

export function useRunWorkflow() {
  return useMutation({
    mutationFn: ({ fingerprint, workflowName, webhookUrl, inputs }: { fingerprint: string; workflowName: string; webhookUrl?: string; inputs?: Record<string, any> }) =>
      alertsApi.runWorkflow(fingerprint, workflowName, webhookUrl, inputs),
    onSuccess: () => {
      message.success('工作流已触发');
    },
    onError: (error: any) => {
      const detail = error?.response?.data?.detail || '工作流执行失败';
      message.error(detail);
    },
  });
}

export function useWorkflows() {
  return useQuery({
    queryKey: ['workflows'],
    queryFn: () => workflowsApi.list().then(res => res.data),
    staleTime: 30000,
    refetchOnMount: true,
  });
}
