import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { tripsApi } from '@/api/trips'
import type { TripInput } from '@/types'

export function useCreateTrip() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: tripsApi.createTrip,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      toast.success('行程创建成功')
    },
    onError: () => {
      toast.error('创建行程失败')
    },
  })
}

export function useGenerateItinerary() {
  return useMutation({
    mutationFn: tripsApi.generateItinerary,
    onSuccess: () => {
      toast.success('行程规划生成成功')
    },
    onError: () => {
      toast.error('生成行程规划失败')
    },
  })
}

export function useMyTrips(params?: { page?: number; pageSize?: number; status?: string }) {
  return useQuery({
    queryKey: ['trips', params],
    queryFn: () => tripsApi.getMyTrips(params),
  })
}

export function useTripDetail(id: string) {
  return useQuery({
    queryKey: ['trip', id],
    queryFn: () => tripsApi.getTripById(id),
    enabled: !!id,
  })
}

export function useUpdateTrip() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<TripInput> }) =>
      tripsApi.updateTrip(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['trip', variables.id] })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      toast.success('行程更新成功')
    },
    onError: () => {
      toast.error('更新行程失败')
    },
  })
}

export function useDeleteTrip() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: tripsApi.deleteTrip,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      toast.success('行程已删除')
    },
    onError: () => {
      toast.error('删除行程失败')
    },
  })
}
