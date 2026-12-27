import { useCallback, useEffect, useRef, useState } from "react";

import api from "../services/api";
import { getUserFriendlyError } from "../lib/user-friendly-errors";
import { GpuFormSheet } from "./gpu-inventory/GpuFormSheet";
import { GpuInventory } from "./gpu-inventory/GpuInventory";
import { GpuPriceUpdater } from "./gpu-inventory/GpuPriceUpdater";
import { GpuReviewDialog } from "./gpu-inventory/GpuReviewDialog";
import {
  cleanInventoryFilters,
  inventoryListUrls,
  matchesInventoryFilters,
  mergeInventoryResults,
  replaceInventoryProduct,
  upsertInventoryProduct,
} from "../lib/inventory-filters";

const emptyResponse = { length: 0, gpus: [] };

function getGpuRecord(responseBody) {
  const gpu =
    responseBody?.gpus ?? responseBody?.data?.data ?? responseBody?.data;

  return gpu && typeof gpu === "object" && !Array.isArray(gpu) ? gpu : null;
}

export function Component({ canManage = false }) {
  const [response, setResponse] = useState(emptyResponse);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [priceUpdateStatuses, setPriceUpdateStatuses] = useState({});
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const [reviewProducts, setReviewProducts] = useState([]);
  const [appliedFilters, setAppliedFilters] = useState({});
  const [filterOptionProducts, setFilterOptionProducts] = useState([]);
  const filtersRef = useRef({});
  const listRequestRef = useRef(0);

  const loadGpus = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");

    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/gpu", filters).map((url) => api.get(url, { signal })),
      );
      const responseBodies = results.map((result) => result.data ?? {});
      const responseBody = responseBodies[0] ?? {};
      const gpus = mergeInventoryResults(
        responseBodies.map((body) => {
          const list = body.gpus ?? body.data?.data ?? body.data;
          return Array.isArray(list) ? list : [];
        }),
      );
      const normalizedResponse = {
        ...responseBody,
        length: gpus.length,
        gpus: Array.isArray(gpus) ? gpus : [],
      };

      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(normalizedResponse.gpus);
      }
      return normalizedResponse;
    } catch (error) {
      if (!signal?.aborted && requestId === listRequestRef.current) {
        setLoadError(getUserFriendlyError(error));
      }
      return null;
    } finally {
      if (!signal?.aborted && requestId === listRequestRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const applyGpuFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadGpus(undefined, nextFilters);
  }, [loadGpus]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadGpus(controller.signal);
    });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadGpus]);

  const addGpu = useCallback(async (gpu) => {
    const result = await api.post("/v1/gpu", gpu);
    const createdGpu = getGpuRecord(result.data);
    if (!createdGpu) {
      throw new Error("The server did not return the created GPU record.");
    }
    setLoadError("");
    const matchesCurrentFilters = matchesInventoryFilters(createdGpu, filtersRef.current);

    if (matchesCurrentFilters) {
      setResponse((currentResponse) => {
        const gpus = upsertInventoryProduct(currentResponse.gpus, createdGpu, filtersRef.current);
        return { ...currentResponse, status: "success", length: gpus.length, gpus };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdGpu));
  }, []);

  const updateGpu = useCallback(async (id, updates) => {
    await api.patch(`/v1/gpu/${id}`, updates);
    const result = await api.get(`/v1/gpu/${id}`);
    const updatedGpu = getGpuRecord(result.data);
    if (!updatedGpu) {
      throw new Error("The server did not return the GPU record.");
    }

    setResponse((currentResponse) => {
      const gpus = replaceInventoryProduct(currentResponse.gpus, updatedGpu, filtersRef.current);

      return { ...currentResponse, length: gpus.length, gpus };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedGpu));
    setReviewProducts((currentProducts) =>
      currentProducts.map((gpu) => (gpu._id === id ? updatedGpu : gpu)),
    );
    return updatedGpu;
  }, []);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });

    const updatedGpu = response.gpus.find((gpu) => gpu._id === id);
    const nextGpu = updatedGpu ? { ...updatedGpu, source } : null;
    if (nextGpu) {
      setResponse((currentResponse) => {
        const gpus = replaceInventoryProduct(currentResponse.gpus, nextGpu, filtersRef.current);
        return { ...currentResponse, length: gpus.length, gpus };
      });
      setFilterOptionProducts((current) => replaceInventoryProduct(current, nextGpu));
    }
    setReviewProducts((currentProducts) =>
      currentProducts.map((gpu) =>
        gpu._id === id ? { ...gpu, source } : gpu,
      ),
    );
  }, [response.gpus]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);

      setResponse((currentResponse) => ({
        ...currentResponse,
        gpus: currentResponse.gpus.map((gpu) =>
          gpu._id === id
            ? {
                ...gpu,
                source: createPayload.source,
                cost_price: createPayload.cost_price,
                isWebsitePage: true,
              }
            : gpu,
        ),
      }));
    }

    const result = await api.get(`/v1/gpu/${id}`);
    const updatedGpu = getGpuRecord(result.data);
    if (!updatedGpu) {
      throw new Error("The server did not return the GPU record.");
    }

    setResponse((currentResponse) => {
      const gpus = replaceInventoryProduct(currentResponse.gpus, updatedGpu, filtersRef.current);
      return { ...currentResponse, length: gpus.length, gpus };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedGpu));

    return updatedGpu.individualPageLink;
  }, []);

  const deleteGpu = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);

    setResponse((currentResponse) => {
      const gpus = currentResponse.gpus.filter((gpu) => gpu._id !== id);

      return { ...currentResponse, length: gpus.length, gpus };
    });
    setFilterOptionProducts((current) => current.filter((gpu) => gpu._id !== id));
  }, []);

  const markGpuReviewed = useCallback(async (id) => {
    await api.patch(`/v1/comp/${id}/review`, { needReview: false });
    const reviewedGpu = response.gpus.find((gpu) => gpu._id === id);
    if (reviewedGpu) {
      const updatedGpu = { ...reviewedGpu, needReview: false };
      setResponse((currentResponse) => {
        const gpus = replaceInventoryProduct(currentResponse.gpus, updatedGpu, filtersRef.current);
        return { ...currentResponse, length: gpus.length, gpus };
      });
      setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedGpu));
    }
  }, [response.gpus]);

  const showGpuReviews = useCallback((products) => {
    const pendingReviews = (products ?? response.gpus).filter(
      (gpu) => gpu.needReview === true,
    );
    setReviewProducts(pendingReviews);
    setIsReviewDialogOpen(true);
  }, [response.gpus]);

  const removeReviewedGpu = useCallback((id) => {
    setReviewProducts((currentProducts) =>
      currentProducts.filter((gpu) => gpu._id !== id),
    );
  }, []);

  const reviewCount = response.gpus.filter((gpu) => gpu.needReview === true).length;

  return (
    <div className="flex flex-col gap-5">
      <GpuInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <GpuFormSheet onSubmit={addGpu} />
            <GpuPriceUpdater
              gpus={filterOptionProducts}
              onRefresh={loadGpus}
              onPriceUpdateComplete={setPriceUpdateStatuses}
              enableReviewQueue
              onShowReviews={showGpuReviews}
            />
          </div>
        )}
        response={response}
        filterOptionProducts={filterOptionProducts}
        appliedFilters={appliedFilters}
        priceUpdateStatuses={priceUpdateStatuses}
        isLoading={isLoading}
        error={loadError}
        onRetry={() => loadGpus()}
        onUpdate={updateGpu}
        onUpdateSource={updateSource}
        onDelete={deleteGpu}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showGpuReviews : undefined}
        onApplyFilters={applyGpuFilters}
      />
      {canManage && <GpuReviewDialog
        open={isReviewDialogOpen}
        onOpenChange={setIsReviewDialogOpen}
        products={reviewProducts}
        onSavePrices={updateGpu}
        onUpdateSource={updateSource}
        onMarkReviewed={markGpuReviewed}
        onReviewed={removeReviewedGpu}
      />}
    </div>
  );
}
