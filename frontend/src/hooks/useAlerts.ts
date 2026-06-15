import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { alertsApi } from '../api/endpoints';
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
    mutationFn: ({ fingerprint, reason }: { fingerprint: string; reason?: string }) =>
      alertsApi.dismiss(fingerprint, reason),
    onSuccess: () => {
      message.success('告警已关闭');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['alert-facets'] });
      queryClient.invalidateQueries({ queryKey: ['alert-stats'] });
    },
    onError: () => message.error('关闭失败'),
  });
}

export function useBatchDismissAlerts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fingerprints, reason }: { fingerprints: string[]; reason?: string }) =>
      alertsApi.batchDismiss(fingerprints, reason),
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
    mutationFn: ({ fingerprint, status }: { fingerprint: string; status: string }) =>
      alertsApi.updateStatus(fingerprint, status),
    onSuccess: () => {
      message.success('状态已更新');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['alert-facets'] });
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
