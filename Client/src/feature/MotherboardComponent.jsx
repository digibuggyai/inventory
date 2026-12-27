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
import { MotherboardFormSheet } from "./motherboard-inventory/MotherboardFormSheet";
import { MotherboardInventory } from "./motherboard-inventory/MotherboardInventory";

const emptyResponse = { length: 0, motherboards: [] };

function getMotherboardRecord(responseBody) {
  const candidates = [
    responseBody?.motherboard,
    responseBody?.data?.motherboard,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(
    (candidate) => candidate && typeof candidate === "object" && !Array.isArray(candidate),
  ) ?? null;
}

function getMotherboardList(responseBody) {
  const candidates = [
    responseBody?.motherboards,
    responseBody?.data?.motherboards,
    responseBody?.data?.data?.data,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
}

export function MotherboardComponent({ canManage = false }) {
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
  } = useProductReviewQueue({ products: response.motherboards, responseKey: "motherboards", setResponse, setFilterOptionProducts, filtersRef });

  const loadMotherboards = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/motherboard", filters).map((url) => api.get(url, { signal })),
      );
      const bodies = results.map((result) => result.data ?? {});
      const body = bodies[0] ?? {};
      const motherboards = mergeInventoryResults(bodies.map(getMotherboardList));
      const normalizedResponse = { ...body, motherboards, length: motherboards.length };
      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(motherboards);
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

  const applyMotherboardFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadMotherboards(undefined, nextFilters);
  }, [loadMotherboards]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadMotherboards(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadMotherboards]);

  const addMotherboard = useCallback(async (motherboard) => {
    const result = await api.post("/v1/motherboard", motherboard);
    const createdMotherboard = getMotherboardRecord(result.data);
    if (!createdMotherboard) throw new Error("The server did not return the created motherboard record.");
    setLoadError("");
    if (matchesInventoryFilters(createdMotherboard, filtersRef.current)) {
      setResponse((current) => {
        const motherboards = upsertInventoryProduct(current.motherboards, createdMotherboard, filtersRef.current);
        return { ...current, status: "success", length: motherboards.length, motherboards };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdMotherboard));
  }, []);

  const updateMotherboard = useCallback(async (id, updates) => {
    await api.patch(`/v1/motherboard/${id}`, updates);
    const result = await api.get(`/v1/motherboard/${id}`);
    const updatedMotherboard = getMotherboardRecord(result.data);
    if (!updatedMotherboard) throw new Error("The server did not return the motherboard record.");
    setResponse((current) => {
      const motherboards = replaceInventoryProduct(current.motherboards, updatedMotherboard, filtersRef.current);
      return { ...current, length: motherboards.length, motherboards };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedMotherboard));
    updateReviewProduct(updatedMotherboard);
    return updatedMotherboard;
  }, [updateReviewProduct]);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });
    const motherboard = response.motherboards.find((item) => item._id === id);
    if (!motherboard) return;
    const updatedMotherboard = { ...motherboard, source };
    setResponse((current) => {
      const motherboards = replaceInventoryProduct(current.motherboards, updatedMotherboard, filtersRef.current);
      return { ...current, length: motherboards.length, motherboards };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedMotherboard));
    updateReviewProduct(updatedMotherboard);
  }, [response.motherboards, updateReviewProduct]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);
    }
    const result = await api.get(`/v1/motherboard/${id}`);
    const updatedMotherboard = getMotherboardRecord(result.data);
    if (!updatedMotherboard) throw new Error("The server did not return the motherboard record.");
    setResponse((current) => {
      const motherboards = replaceInventoryProduct(current.motherboards, updatedMotherboard, filtersRef.current);
      return { ...current, length: motherboards.length, motherboards };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedMotherboard));
    return updatedMotherboard.individualPageLink;
  }, []);

  const deleteMotherboard = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);
    setResponse((current) => {
      const motherboards = current.motherboards.filter((item) => item._id !== id);
      return { ...current, length: motherboards.length, motherboards };
    });
    setFilterOptionProducts((current) => current.filter((item) => item._id !== id));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <MotherboardInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <MotherboardFormSheet onSubmit={addMotherboard} />
            <GpuPriceUpdater
              products={filterOptionProducts}
              categoryLabel="Motherboard"
              responseKey="motherboards"
              onRefresh={loadMotherboards}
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
        onRetry={() => loadMotherboards()}
        onUpdate={updateMotherboard}
        onUpdateSource={updateSource}
        onDelete={deleteMotherboard}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showReviews : undefined}
        onApplyFilters={applyMotherboardFilters}
      />
      {canManage && <GpuReviewDialog categoryLabel="Motherboard" open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen} products={reviewProducts} onSavePrices={updateMotherboard} onUpdateSource={updateSource} onMarkReviewed={markReviewed} onReviewed={removeReviewedProduct} />}
    </div>
  );
}
