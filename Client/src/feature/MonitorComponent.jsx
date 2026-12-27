import { useCallback, useEffect, useRef, useState } from "react";

import api from "../services/api";
import { getUserFriendlyError } from "../lib/user-friendly-errors";
import { useProductReviewQueue } from "../hooks/use-product-review-queue";
import {
  cleanInventoryFilters,
  inventoryListUrls,
  matchesInventoryFilters,
  mergeInventoryResults,
  replaceInventoryProduct,
  upsertInventoryProduct,
} from "../lib/inventory-filters";
import { GpuPriceUpdater } from "./gpu-inventory/GpuPriceUpdater";
import { GpuReviewDialog } from "./gpu-inventory/GpuReviewDialog";
import { MonitorFormSheet } from "./monitor-inventory/MonitorFormSheet";
import { MonitorInventory } from "./monitor-inventory/MonitorInventory";

const emptyResponse = { length: 0, monitors: [] };

function getMonitorRecord(responseBody) {
  const candidates = [
    responseBody?.monitor,
    responseBody?.data?.monitor,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(
    (candidate) => candidate && typeof candidate === "object" && !Array.isArray(candidate),
  ) ?? null;
}

function getMonitorList(responseBody) {
  const candidates = [
    responseBody?.monitors,
    responseBody?.data?.monitors,
    responseBody?.data?.data?.data,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
}

export function MonitorComponent({ canManage = false }) {
  const [response, setResponse] = useState(emptyResponse);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [priceUpdateStatuses, setPriceUpdateStatuses] = useState({});
  const [appliedFilters, setAppliedFilters] = useState({});
  const [filterOptionProducts, setFilterOptionProducts] = useState([]);
  const filtersRef = useRef({});
  const listRequestRef = useRef(0);
  const {
    isReviewDialogOpen, setIsReviewDialogOpen, reviewProducts, reviewCount,
    showReviews, markReviewed, updateReviewProduct, removeReviewedProduct,
  } = useProductReviewQueue({ products: response.monitors, responseKey: "monitors", setResponse, setFilterOptionProducts, filtersRef });

  const loadMonitors = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/monitor", filters).map((url) => api.get(url, { signal })),
      );
      const bodies = results.map((result) => result.data ?? {});
      const body = bodies[0] ?? {};
      const monitors = mergeInventoryResults(bodies.map(getMonitorList));
      const normalizedResponse = { ...body, monitors, length: monitors.length };
      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(monitors);
      }
      return normalizedResponse;
    } catch (error) {
      if (!signal?.aborted && requestId === listRequestRef.current) {
        setLoadError(getUserFriendlyError(error));
      }
      return null;
    } finally {
      if (!signal?.aborted && requestId === listRequestRef.current) setIsLoading(false);
    }
  }, []);

  const applyMonitorFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadMonitors(undefined, nextFilters);
  }, [loadMonitors]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadMonitors(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadMonitors]);

  const addMonitor = useCallback(async (monitor) => {
    const result = await api.post("/v1/monitor", monitor);
    const createdMonitor = getMonitorRecord(result.data);
    if (!createdMonitor) throw new Error("The server did not return the created monitor record.");
    setLoadError("");
    if (matchesInventoryFilters(createdMonitor, filtersRef.current)) {
      setResponse((current) => {
        const monitors = upsertInventoryProduct(current.monitors, createdMonitor, filtersRef.current);
        return { ...current, status: "success", length: monitors.length, monitors };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdMonitor));
  }, []);

  const updateMonitor = useCallback(async (id, updates) => {
    await api.patch(`/v1/monitor/${id}`, updates);
    const result = await api.get(`/v1/monitor/${id}`);
    const updatedMonitor = getMonitorRecord(result.data);
    if (!updatedMonitor) throw new Error("The server did not return the monitor record.");
    setResponse((current) => {
      const monitors = replaceInventoryProduct(current.monitors, updatedMonitor, filtersRef.current);
      return { ...current, length: monitors.length, monitors };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedMonitor));
    updateReviewProduct(updatedMonitor);
    return updatedMonitor;
  }, [updateReviewProduct]);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });
    const monitor = response.monitors.find((item) => item._id === id);
    if (!monitor) return;
    const updatedMonitor = { ...monitor, source };
    setResponse((current) => {
      const monitors = replaceInventoryProduct(current.monitors, updatedMonitor, filtersRef.current);
      return { ...current, length: monitors.length, monitors };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedMonitor));
    updateReviewProduct(updatedMonitor);
  }, [response.monitors, updateReviewProduct]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);
    }
    const result = await api.get(`/v1/monitor/${id}`);
    const updatedMonitor = getMonitorRecord(result.data);
    if (!updatedMonitor) throw new Error("The server did not return the monitor record.");
    setResponse((current) => {
      const monitors = replaceInventoryProduct(current.monitors, updatedMonitor, filtersRef.current);
      return { ...current, length: monitors.length, monitors };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedMonitor));
    return updatedMonitor.individualPageLink;
  }, []);

  const deleteMonitor = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);
    setResponse((current) => {
      const monitors = current.monitors.filter((item) => item._id !== id);
      return { ...current, length: monitors.length, monitors };
    });
    setFilterOptionProducts((current) => current.filter((item) => item._id !== id));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <MonitorInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <MonitorFormSheet onSubmit={addMonitor} />
            <GpuPriceUpdater
              products={filterOptionProducts}
              categoryLabel="Monitor"
              responseKey="monitors"
              onRefresh={loadMonitors}
              onPriceUpdateComplete={setPriceUpdateStatuses}
              enableReviewQueue
              onShowReviews={showReviews}
            />
          </div>
        )}
        response={response}
        filterOptionProducts={filterOptionProducts}
        appliedFilters={appliedFilters}
        priceUpdateStatuses={priceUpdateStatuses}
        isLoading={isLoading}
        error={loadError}
        onRetry={() => loadMonitors()}
        onUpdate={updateMonitor}
        onUpdateSource={updateSource}
        onDelete={deleteMonitor}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showReviews : undefined}
        onApplyFilters={applyMonitorFilters}
      />
      {canManage && <GpuReviewDialog categoryLabel="Monitor" open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen} products={reviewProducts} onSavePrices={updateMonitor} onUpdateSource={updateSource} onMarkReviewed={markReviewed} onReviewed={removeReviewedProduct} />}
    </div>
  );
}
