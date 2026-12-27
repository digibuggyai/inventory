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
import { CoolerFormSheet } from "./cooler-inventory/CoolerFormSheet";
import { CoolerInventory } from "./cooler-inventory/CoolerInventory";

const emptyResponse = { length: 0, coolers: [] };

function getCoolerRecord(responseBody) {
  const candidates = [
    responseBody?.cooler,
    responseBody?.data?.cooler,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(
    (candidate) => candidate && typeof candidate === "object" && !Array.isArray(candidate),
  ) ?? null;
}

function getCoolerList(responseBody) {
  const candidates = [
    responseBody?.coolers,
    responseBody?.data?.coolers,
    responseBody?.data?.data?.data,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
}

export function CoolerComponent({ canManage = false }) {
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
  } = useProductReviewQueue({ products: response.coolers, responseKey: "coolers", setResponse, setFilterOptionProducts, filtersRef });

  const loadCoolers = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/cooler", filters).map((url) => api.get(url, { signal })),
      );
      const bodies = results.map((result) => result.data ?? {});
      const body = bodies[0] ?? {};
      const coolers = mergeInventoryResults(bodies.map(getCoolerList));
      const normalizedResponse = { ...body, coolers, length: coolers.length };
      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(coolers);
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

  const applyCoolerFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadCoolers(undefined, nextFilters);
  }, [loadCoolers]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadCoolers(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadCoolers]);

  const addCooler = useCallback(async (cooler) => {
    const result = await api.post("/v1/cooler", cooler);
    const createdCooler = getCoolerRecord(result.data);
    if (!createdCooler) throw new Error("The server did not return the created cooler record.");
    setLoadError("");
    if (matchesInventoryFilters(createdCooler, filtersRef.current)) {
      setResponse((current) => {
        const coolers = upsertInventoryProduct(current.coolers, createdCooler, filtersRef.current);
        return { ...current, status: "success", length: coolers.length, coolers };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdCooler));
  }, []);

  const updateCooler = useCallback(async (id, updates) => {
    await api.patch(`/v1/cooler/${id}`, updates);
    const result = await api.get(`/v1/cooler/${id}`);
    const updatedCooler = getCoolerRecord(result.data);
    if (!updatedCooler) throw new Error("The server did not return the cooler record.");
    setResponse((current) => {
      const coolers = replaceInventoryProduct(current.coolers, updatedCooler, filtersRef.current);
      return { ...current, length: coolers.length, coolers };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedCooler));
    updateReviewProduct(updatedCooler);
    return updatedCooler;
  }, [updateReviewProduct]);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });
    const cooler = response.coolers.find((item) => item._id === id);
    if (!cooler) return;
    const updatedCooler = { ...cooler, source };
    setResponse((current) => {
      const coolers = replaceInventoryProduct(current.coolers, updatedCooler, filtersRef.current);
      return { ...current, length: coolers.length, coolers };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedCooler));
    updateReviewProduct(updatedCooler);
  }, [response.coolers, updateReviewProduct]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);
    }
    const result = await api.get(`/v1/cooler/${id}`);
    const updatedCooler = getCoolerRecord(result.data);
    if (!updatedCooler) throw new Error("The server did not return the cooler record.");
    setResponse((current) => {
      const coolers = replaceInventoryProduct(current.coolers, updatedCooler, filtersRef.current);
      return { ...current, length: coolers.length, coolers };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedCooler));
    return updatedCooler.individualPageLink;
  }, []);

  const deleteCooler = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);
    setResponse((current) => {
      const coolers = current.coolers.filter((item) => item._id !== id);
      return { ...current, length: coolers.length, coolers };
    });
    setFilterOptionProducts((current) => current.filter((item) => item._id !== id));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <CoolerInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <CoolerFormSheet onSubmit={addCooler} />
            <GpuPriceUpdater
              products={filterOptionProducts}
              categoryLabel="Cooler"
              responseKey="coolers"
              onRefresh={loadCoolers}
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
        onRetry={() => loadCoolers()}
        onUpdate={updateCooler}
        onUpdateSource={updateSource}
        onDelete={deleteCooler}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showReviews : undefined}
        onApplyFilters={applyCoolerFilters}
      />
      {canManage && <GpuReviewDialog categoryLabel="Cooler" open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen} products={reviewProducts} onSavePrices={updateCooler} onUpdateSource={updateSource} onMarkReviewed={markReviewed} onReviewed={removeReviewedProduct} />}
    </div>
  );
}
