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
import { ProcessorFormSheet } from "./processor-inventory/ProcessorFormSheet";
import { ProcessorInventory } from "./processor-inventory/ProcessorInventory";

const emptyResponse = { length: 0, processors: [] };

function getProcessorRecord(responseBody) {
  const candidates = [
    responseBody?.processor,
    responseBody?.data?.processor,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(
    (candidate) => candidate && typeof candidate === "object" && !Array.isArray(candidate),
  ) ?? null;
}

function getProcessorList(responseBody) {
  const candidates = [
    responseBody?.processors,
    responseBody?.data?.processors,
    responseBody?.data?.data?.data,
    responseBody?.data?.data,
    responseBody?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
}

export function ProcessorComponent({ canManage = false }) {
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
  } = useProductReviewQueue({ products: response.processors, responseKey: "processors", setResponse, setFilterOptionProducts, filtersRef });

  const loadProcessors = useCallback(async (signal, filters = filtersRef.current) => {
    const requestId = ++listRequestRef.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all(
        inventoryListUrls("/v1/processor", filters).map((url) => api.get(url, { signal })),
      );
      const bodies = results.map((result) => result.data ?? {});
      const body = bodies[0] ?? {};
      const processors = mergeInventoryResults(bodies.map(getProcessorList));
      const normalizedResponse = { ...body, processors, length: processors.length };
      if (requestId === listRequestRef.current) {
        setResponse(normalizedResponse);
        if (Object.keys(filters).length === 0) setFilterOptionProducts(processors);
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

  const applyProcessorFilters = useCallback((filters) => {
    const nextFilters = cleanInventoryFilters(filters);
    filtersRef.current = nextFilters;
    setAppliedFilters(nextFilters);
    loadProcessors(undefined, nextFilters);
  }, [loadProcessors]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) loadProcessors(controller.signal);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [loadProcessors]);

  const addProcessor = useCallback(async (processor) => {
    const result = await api.post("/v1/processor", processor);
    const createdProcessor = getProcessorRecord(result.data);
    if (!createdProcessor) throw new Error("The server did not return the created processor record.");
    setLoadError("");
    if (matchesInventoryFilters(createdProcessor, filtersRef.current)) {
      setResponse((current) => {
        const processors = upsertInventoryProduct(current.processors, createdProcessor, filtersRef.current);
        return { ...current, status: "success", length: processors.length, processors };
      });
    }
    setFilterOptionProducts((current) => upsertInventoryProduct(current, createdProcessor));
  }, []);

  const updateProcessor = useCallback(async (id, updates) => {
    await api.patch(`/v1/processor/${id}`, updates);
    const result = await api.get(`/v1/processor/${id}`);
    const updatedProcessor = getProcessorRecord(result.data);
    if (!updatedProcessor) throw new Error("The server did not return the processor record.");
    setResponse((current) => {
      const processors = replaceInventoryProduct(current.processors, updatedProcessor, filtersRef.current);
      return { ...current, length: processors.length, processors };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedProcessor));
    updateReviewProduct(updatedProcessor);
    return updatedProcessor;
  }, [updateReviewProduct]);

  const updateSource = useCallback(async (id, source) => {
    await api.patch(`/v1/comp/${id}/stock`, { source });
    const processor = response.processors.find((item) => item._id === id);
    if (!processor) return;
    const updatedProcessor = { ...processor, source };
    setResponse((current) => {
      const processors = replaceInventoryProduct(current.processors, updatedProcessor, filtersRef.current);
      return { ...current, length: processors.length, processors };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedProcessor));
    updateReviewProduct(updatedProcessor);
  }, [response.processors, updateReviewProduct]);

  const createWebsitePage = useCallback(async (id, pageAlreadyExists, createPayload) => {
    if (!pageAlreadyExists) {
      await api.patch(`/v1/comp/${id}/createpage`, createPayload);
    }
    const result = await api.get(`/v1/processor/${id}`);
    const updatedProcessor = getProcessorRecord(result.data);
    if (!updatedProcessor) throw new Error("The server did not return the processor record.");
    setResponse((current) => {
      const processors = replaceInventoryProduct(current.processors, updatedProcessor, filtersRef.current);
      return { ...current, length: processors.length, processors };
    });
    setFilterOptionProducts((current) => replaceInventoryProduct(current, updatedProcessor));
    return updatedProcessor.individualPageLink;
  }, []);

  const deleteProcessor = useCallback(async (id) => {
    await api.delete(`/v1/comp/${id}/delete`);
    setResponse((current) => {
      const processors = current.processors.filter((item) => item._id !== id);
      return { ...current, length: processors.length, processors };
    });
    setFilterOptionProducts((current) => current.filter((item) => item._id !== id));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <ProcessorInventory
        actions={canManage && (
          <div className="flex flex-wrap gap-2">
            <ProcessorFormSheet onSubmit={addProcessor} />
            <GpuPriceUpdater
              products={filterOptionProducts}
              categoryLabel="Processor"
              responseKey="processors"
              onRefresh={loadProcessors}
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
        onRetry={() => loadProcessors()}
        onUpdate={updateProcessor}
        onUpdateSource={updateSource}
        onDelete={deleteProcessor}
        onCreateWebsitePage={createWebsitePage}
        canManage={canManage}
        needReviewCount={canManage ? reviewCount : 0}
        onShowReviews={canManage ? showReviews : undefined}
        onApplyFilters={applyProcessorFilters}
      />
      {canManage && <GpuReviewDialog categoryLabel="Processor" open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen} products={reviewProducts} onSavePrices={updateProcessor} onUpdateSource={updateSource} onMarkReviewed={markReviewed} onReviewed={removeReviewedProduct} />}
    </div>
  );
}
