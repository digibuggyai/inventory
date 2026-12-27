import { useCallback, useEffect, useRef, useState } from "react";

import api from "../services/api";
import { getUserFriendlyError } from "../lib/user-friendly-errors";
import { useProductReviewQueue } from "../hooks/use-product-review-queue";
import { GpuPriceUpdater } from "./gpu-inventory/GpuPriceUpdater";
import { GpuReviewDialog } from "./gpu-inventory/GpuReviewDialog";
import { RamFormSheet } from "./ram-inventory/RamFormSheet";
import { RamInventory } from "./ram-inventory/RamInventory";
import {
  cleanInventoryFilters,
  inventoryListUrls,
  matchesInventoryFilters,
  mergeInventoryResults,
  replaceInventoryProduct,
  upsertInventoryProduct,
} from "../lib/inventory-filters";

const emptyResponse = { length: 0, rams: [] };

function getRamRecord(responseBody) {
  const candidates = [
    responseBody?.ram,
    responseBody?.data?.ram,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(
    (candidate) => candidate && typeof candidate === "object" && !Array.isArray(candidate),
  ) ?? null;
}

function getRamList(responseBody) {
  const candidates = [
    responseBody?.rams,
    responseBody?.data?.rams,
    responseBody?.data?.data?.data,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
}

export function RamComponent({ canManage = false }) {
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
  } = useProductReviewQueue({ products: response.rams, responseKey: "rams", setResponse, setFilterOptionProducts, filtersRef });

  const loadRams = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/ram", filters).map((url) => api.get(url, { signal })),
      );
      const bodies = results.map((result) => result.data ?? {});
      const body = bodies[0] ?? {};
      const rams = mergeInventoryResults(bodies.map(getRamList));
      const normalizedResponse = { ...body, rams, length: rams.length };
      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(rams);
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

  const applyRamFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadRams(undefined, nextFilters);
  }, [loadRams]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadRams(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadRams]);

  const addRam = useCallback(async (ram) => {
    const result = await api.post("/v1/ram", ram);
    const createdRam = getRamRecord(result.data);
    if (!createdRam) throw new Error("The server did not return the created RAM record.");
    setLoadError("");
    if (matchesInventoryFilters(createdRam, filtersRef.current)) {
      setResponse((current) => {
        const rams = upsertInventoryProduct(current.rams, createdRam, filtersRef.current);
        return { ...current, status: "success", length: rams.length, rams };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdRam));
  }, []);

  const updateRam = useCallback(async (id, updates) => {
    await api.patch(`/v1/ram/${id}`, updates);
    const result = await api.get(`/v1/ram/${id}`);
    const updatedRam = getRamRecord(result.data);
    if (!updatedRam) throw new Error("The server did not return the RAM record.");
    setResponse((current) => {
      const rams = replaceInventoryProduct(current.rams, updatedRam, filtersRef.current);
      return { ...current, length: rams.length, rams };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedRam));
    updateReviewProduct(updatedRam);
    return updatedRam;
  }, [updateReviewProduct]);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });
    const ram = response.rams.find((item) => item._id === id);
    if (!ram) return;
    const updatedRam = { ...ram, source };
    setResponse((current) => {
      const rams = replaceInventoryProduct(current.rams, updatedRam, filtersRef.current);
      return { ...current, length: rams.length, rams };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedRam));
    updateReviewProduct(updatedRam);
  }, [response.rams, updateReviewProduct]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);
      const ram = response.rams.find((item) => item._id === id);
      if (ram) {
        const updatedRam = {
          ...ram,
          source: createPayload.source,
          cost_price: createPayload.cost_price,
          isWebsitePage: true,
        };
        setResponse((current) => {
          const rams = replaceInventoryProduct(current.rams, updatedRam, filtersRef.current);
          return { ...current, length: rams.length, rams };
        });
        setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedRam));
      }
    }

    const result = await api.get(`/v1/ram/${id}`);
    const updatedRam = getRamRecord(result.data);
    if (!updatedRam) throw new Error("The server did not return the RAM record.");
    setResponse((current) => {
      const rams = replaceInventoryProduct(current.rams, updatedRam, filtersRef.current);
      return { ...current, length: rams.length, rams };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedRam));
    return updatedRam.individualPageLink;
  }, [response.rams]);

  const deleteRam = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);
    setResponse((current) => {
      const rams = current.rams.filter((ram) => ram._id !== id);
      return { ...current, length: rams.length, rams };
    });
    setFilterOptionProducts((current) => current.filter((ram) => ram._id !== id));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <RamInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <RamFormSheet onSubmit={addRam} />
            <GpuPriceUpdater
              products={filterOptionProducts}
              categoryLabel="RAM"
              responseKey="rams"
              onRefresh={loadRams}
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
        onRetry={() => loadRams()}
        onUpdate={updateRam}
        onUpdateSource={updateSource}
        onDelete={deleteRam}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showReviews : undefined}
        onApplyFilters={applyRamFilters}
      />
      {canManage && <GpuReviewDialog categoryLabel="RAM" open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen} products={reviewProducts} onSavePrices={updateRam} onUpdateSource={updateSource} onMarkReviewed={markReviewed} onReviewed={removeReviewedProduct} />}
    </div>
  );
}
