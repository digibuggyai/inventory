import { useCallback, useEffect, useRef, useState } from "react";

import api from "../services/api";
import { getUserFriendlyError } from "../lib/user-friendly-errors";
import { useProductReviewQueue } from "../hooks/use-product-review-queue";
import { GpuPriceUpdater } from "./gpu-inventory/GpuPriceUpdater";
import { GpuReviewDialog } from "./gpu-inventory/GpuReviewDialog";
import { StorageFormSheet } from "./storage-inventory/StorageFormSheet";
import { StorageInventory } from "./storage-inventory/StorageInventory";
import {
  cleanInventoryFilters,
  inventoryListUrls,
  matchesInventoryFilters,
  mergeInventoryResults,
  replaceInventoryProduct,
  upsertInventoryProduct,
} from "../lib/inventory-filters";

const emptyResponse = { length: 0, storages: [] };

function getStorageRecord(responseBody) {
  const candidates = [
    responseBody?.storage,
    responseBody?.data?.storage,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find((candidate) =>
    candidate && typeof candidate === "object" && !Array.isArray(candidate),
  ) ?? null;
}

function getStorageList(responseBody) {
  const candidates = [
    responseBody?.storages,
    responseBody?.data?.storages,
    responseBody?.data?.data?.data,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
}

export function StorageComponent({ canManage = false }) {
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
  } = useProductReviewQueue({ products: response.storages, responseKey: "storages", setResponse, setFilterOptionProducts, filtersRef });

  const loadStorages = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/storage", filters).map((url) => api.get(url, { signal })),
      );
      const bodies = results.map((result) => result.data ?? {});
      const body = bodies[0] ?? {};
      const storages = mergeInventoryResults(bodies.map(getStorageList));
      const normalizedResponse = {
        ...body,
        storages,
        length: storages.length,
      };
      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(storages);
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

  const applyStorageFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadStorages(undefined, nextFilters);
  }, [loadStorages]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadStorages(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadStorages]);

  const addStorage = useCallback(async (storage) => {
    const result = await api.post("/v1/storage", storage);
    const createdStorage = getStorageRecord(result.data);
    if (!createdStorage) throw new Error("The server did not return the created storage record.");
    setLoadError("");
    if (matchesInventoryFilters(createdStorage, filtersRef.current)) {
      setResponse((current) => {
        const storages = upsertInventoryProduct(current.storages, createdStorage, filtersRef.current);
        return { ...current, status: "success", length: storages.length, storages };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdStorage));
  }, []);

  const updateStorage = useCallback(async (id, updates) => {
    await api.patch(`/v1/storage/${id}`, updates);
    const result = await api.get(`/v1/storage/${id}`);
    const updatedStorage = getStorageRecord(result.data);
    if (!updatedStorage) throw new Error("The server did not return the storage record.");
    setResponse((current) => {
      const storages = replaceInventoryProduct(current.storages, updatedStorage, filtersRef.current);
      return { ...current, length: storages.length, storages };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedStorage));
    updateReviewProduct(updatedStorage);
    return updatedStorage;
  }, [updateReviewProduct]);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });
    const storage = response.storages.find((item) => item._id === id);
    if (!storage) return;
    const updatedStorage = { ...storage, source };
    setResponse((current) => {
      const storages = replaceInventoryProduct(current.storages, updatedStorage, filtersRef.current);
      return { ...current, length: storages.length, storages };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedStorage));
    updateReviewProduct(updatedStorage);
  }, [response.storages, updateReviewProduct]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);
      const storage = response.storages.find((item) => item._id === id);
      if (storage) {
        const updatedStorage = {
          ...storage,
          source: createPayload.source,
          cost_price: createPayload.cost_price,
          isWebsitePage: true,
        };
        setResponse((current) => {
          const storages = replaceInventoryProduct(current.storages, updatedStorage, filtersRef.current);
          return { ...current, length: storages.length, storages };
        });
        setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedStorage));
      }
    }

    const result = await api.get(`/v1/storage/${id}`);
    const updatedStorage = getStorageRecord(result.data);
    if (!updatedStorage) throw new Error("The server did not return the storage record.");
    setResponse((current) => {
      const storages = replaceInventoryProduct(current.storages, updatedStorage, filtersRef.current);
      return { ...current, length: storages.length, storages };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedStorage));
    return updatedStorage.individualPageLink;
  }, [response.storages]);

  const deleteStorage = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);
    setResponse((current) => {
      const storages = current.storages.filter((storage) => storage._id !== id);
      return { ...current, length: storages.length, storages };
    });
    setFilterOptionProducts((current) => current.filter((storage) => storage._id !== id));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <StorageInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <StorageFormSheet onSubmit={addStorage} />
            <GpuPriceUpdater
              products={filterOptionProducts}
              categoryLabel="Storage"
              responseKey="storages"
              onRefresh={loadStorages}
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
        onRetry={() => loadStorages()}
        onUpdate={updateStorage}
        onUpdateSource={updateSource}
        onDelete={deleteStorage}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showReviews : undefined}
        onApplyFilters={applyStorageFilters}
      />
      {canManage && <GpuReviewDialog categoryLabel="Storage" open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen} products={reviewProducts} onSavePrices={updateStorage} onUpdateSource={updateSource} onMarkReviewed={markReviewed} onReviewed={removeReviewedProduct} />}
    </div>
  );
}
