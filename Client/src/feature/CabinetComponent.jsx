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
import { CabinetFormSheet } from "./cabinet-inventory/CabinetFormSheet";
import { CabinetInventory } from "./cabinet-inventory/CabinetInventory";

const emptyResponse = { length: 0, cabinets: [] };

function getCabinetRecord(responseBody) {
  const candidates = [
    responseBody?.cabinet,
    responseBody?.data?.cabinet,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(
    (candidate) => candidate && typeof candidate === "object" && !Array.isArray(candidate),
  ) ?? null;
}

function getCabinetList(responseBody) {
  const candidates = [
    responseBody?.cabinets,
    responseBody?.data?.cabinets,
    responseBody?.data?.data?.data,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
}

export function CabinetComponent({ canManage = false }) {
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
  } = useProductReviewQueue({ products: response.cabinets, responseKey: "cabinets", setResponse, setFilterOptionProducts, filtersRef });

  const loadCabinets = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/cabinet", filters).map((url) => api.get(url, { signal })),
      );
      const bodies = results.map((result) => result.data ?? {});
      const body = bodies[0] ?? {};
      const cabinets = mergeInventoryResults(bodies.map(getCabinetList));
      const normalizedResponse = { ...body, cabinets, length: cabinets.length };
      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(cabinets);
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

  const applyCabinetFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadCabinets(undefined, nextFilters);
  }, [loadCabinets]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadCabinets(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadCabinets]);

  const addCabinet = useCallback(async (cabinet) => {
    const result = await api.post("/v1/cabinet", cabinet);
    const createdCabinet = getCabinetRecord(result.data);
    if (!createdCabinet) throw new Error("The server did not return the created cabinet record.");
    setLoadError("");
    if (matchesInventoryFilters(createdCabinet, filtersRef.current)) {
      setResponse((current) => {
        const cabinets = upsertInventoryProduct(current.cabinets, createdCabinet, filtersRef.current);
        return { ...current, status: "success", length: cabinets.length, cabinets };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdCabinet));
  }, []);

  const updateCabinet = useCallback(async (id, updates) => {
    await api.patch(`/v1/cabinet/${id}`, updates);
    const result = await api.get(`/v1/cabinet/${id}`);
    const updatedCabinet = getCabinetRecord(result.data);
    if (!updatedCabinet) throw new Error("The server did not return the cabinet record.");
    setResponse((current) => {
      const cabinets = replaceInventoryProduct(current.cabinets, updatedCabinet, filtersRef.current);
      return { ...current, length: cabinets.length, cabinets };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedCabinet));
    updateReviewProduct(updatedCabinet);
    return updatedCabinet;
  }, [updateReviewProduct]);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });
    const cabinet = response.cabinets.find((item) => item._id === id);
    if (!cabinet) return;
    const updatedCabinet = { ...cabinet, source };
    setResponse((current) => {
      const cabinets = replaceInventoryProduct(current.cabinets, updatedCabinet, filtersRef.current);
      return { ...current, length: cabinets.length, cabinets };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedCabinet));
    updateReviewProduct(updatedCabinet);
  }, [response.cabinets, updateReviewProduct]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);
    }
    const result = await api.get(`/v1/cabinet/${id}`);
    const updatedCabinet = getCabinetRecord(result.data);
    if (!updatedCabinet) throw new Error("The server did not return the cabinet record.");
    setResponse((current) => {
      const cabinets = replaceInventoryProduct(current.cabinets, updatedCabinet, filtersRef.current);
      return { ...current, length: cabinets.length, cabinets };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedCabinet));
    return updatedCabinet.individualPageLink;
  }, []);

  const deleteCabinet = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);
    setResponse((current) => {
      const cabinets = current.cabinets.filter((item) => item._id !== id);
      return { ...current, length: cabinets.length, cabinets };
    });
    setFilterOptionProducts((current) => current.filter((item) => item._id !== id));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <CabinetInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <CabinetFormSheet onSubmit={addCabinet} />
            <GpuPriceUpdater
              products={filterOptionProducts}
              categoryLabel="Cabinet"
              responseKey="cabinets"
              onRefresh={loadCabinets}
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
        onRetry={() => loadCabinets()}
        onUpdate={updateCabinet}
        onUpdateSource={updateSource}
        onDelete={deleteCabinet}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showReviews : undefined}
        onApplyFilters={applyCabinetFilters}
      />
      {canManage && <GpuReviewDialog categoryLabel="Cabinet" open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen} products={reviewProducts} onSavePrices={updateCabinet} onUpdateSource={updateSource} onMarkReviewed={markReviewed} onReviewed={removeReviewedProduct} />}
    </div>
  );
}
