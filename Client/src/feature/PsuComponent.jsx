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
import { PsuFormSheet } from "./psu-inventory/PsuFormSheet";
import { PsuInventory } from "./psu-inventory/PsuInventory";

const emptyResponse = { length: 0, psus: [] };

function getPsuRecord(responseBody) {
  const candidates = [
    responseBody?.psu,
    responseBody?.data?.psu,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(
    (candidate) => candidate && typeof candidate === "object" && !Array.isArray(candidate),
  ) ?? null;
}

function getPsuList(responseBody) {
  const candidates = [
    responseBody?.psus,
    responseBody?.data?.psus,
    responseBody?.data?.data?.data,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
}

export function PsuComponent({ canManage = false }) {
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
  } = useProductReviewQueue({ products: response.psus, responseKey: "psus", setResponse, setFilterOptionProducts, filtersRef });

  const loadPsus = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/psu", filters).map((url) => api.get(url, { signal })),
      );
      const bodies = results.map((result) => result.data ?? {});
      const body = bodies[0] ?? {};
      const psus = mergeInventoryResults(bodies.map(getPsuList));
      const normalizedResponse = { ...body, psus, length: psus.length };
      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(psus);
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

  const applyPsuFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadPsus(undefined, nextFilters);
  }, [loadPsus]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadPsus(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadPsus]);

  const addPsu = useCallback(async (psu) => {
    const result = await api.post("/v1/psu", psu);
    const createdPsu = getPsuRecord(result.data);
    if (!createdPsu) throw new Error("The server did not return the created PSU record.");
    setLoadError("");
    if (matchesInventoryFilters(createdPsu, filtersRef.current)) {
      setResponse((current) => {
        const psus = upsertInventoryProduct(current.psus, createdPsu, filtersRef.current);
        return { ...current, status: "success", length: psus.length, psus };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdPsu));
  }, []);

  const updatePsu = useCallback(async (id, updates) => {
    await api.patch(`/v1/psu/${id}`, updates);
    const result = await api.get(`/v1/psu/${id}`);
    const updatedPsu = getPsuRecord(result.data);
    if (!updatedPsu) throw new Error("The server did not return the PSU record.");
    setResponse((current) => {
      const psus = replaceInventoryProduct(current.psus, updatedPsu, filtersRef.current);
      return { ...current, length: psus.length, psus };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedPsu));
    updateReviewProduct(updatedPsu);
    return updatedPsu;
  }, [updateReviewProduct]);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });
    const psu = response.psus.find((item) => item._id === id);
    if (!psu) return;
    const updatedPsu = { ...psu, source };
    setResponse((current) => {
      const psus = replaceInventoryProduct(current.psus, updatedPsu, filtersRef.current);
      return { ...current, length: psus.length, psus };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedPsu));
    updateReviewProduct(updatedPsu);
  }, [response.psus, updateReviewProduct]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);
    }
    const result = await api.get(`/v1/psu/${id}`);
    const updatedPsu = getPsuRecord(result.data);
    if (!updatedPsu) throw new Error("The server did not return the PSU record.");
    setResponse((current) => {
      const psus = replaceInventoryProduct(current.psus, updatedPsu, filtersRef.current);
      return { ...current, length: psus.length, psus };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedPsu));
    return updatedPsu.individualPageLink;
  }, []);

  const deletePsu = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);
    setResponse((current) => {
      const psus = current.psus.filter((item) => item._id !== id);
      return { ...current, length: psus.length, psus };
    });
    setFilterOptionProducts((current) => current.filter((item) => item._id !== id));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <PsuInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <PsuFormSheet onSubmit={addPsu} />
            <GpuPriceUpdater
              products={filterOptionProducts}
              categoryLabel="PSU"
              responseKey="psus"
              onRefresh={loadPsus}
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
        onRetry={() => loadPsus()}
        onUpdate={updatePsu}
        onUpdateSource={updateSource}
        onDelete={deletePsu}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showReviews : undefined}
        onApplyFilters={applyPsuFilters}
      />
      {canManage && <GpuReviewDialog categoryLabel="PSU" open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen} products={reviewProducts} onSavePrices={updatePsu} onUpdateSource={updateSource} onMarkReviewed={markReviewed} onReviewed={removeReviewedProduct} />}
    </div>
  );
}
