"use client";

import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";

export function useResourceQuery(queryKey, queryFn, options = {}) {
  return useQuery({
    queryKey,
    queryFn,
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useResourceMutation(mutationFn, affectedQueryKeys, options = {}) {
  const queryClient = useQueryClient();
  const callerOnSuccess = options.onSuccess;
  return useMutation({
    ...options,
    mutationFn,
    onSuccess: async (...args) => {
      await Promise.all((affectedQueryKeys || []).map((queryKey) =>
        queryClient.invalidateQueries({ queryKey })
      ));
      await callerOnSuccess?.(...args);
    },
  });
}
