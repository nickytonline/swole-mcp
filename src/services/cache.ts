import NodeCache from "node-cache";
import { getConfig } from "../config.ts";
import { logger } from "../logger.ts";

class CacheManager {
  private cache: NodeCache;
  private ttl: number;

  constructor() {
    const config = getConfig();
    this.ttl = config.CACHE_TTL_SECONDS;

    this.cache = new NodeCache({
      stdTTL: this.ttl,
      checkperiod: this.ttl * 0.2, // Check for expired keys every 20% of TTL
      useClones: false, // Don't clone objects for better performance
      deleteOnExpire: true,
      enableLegacyCallbacks: false,
    });

    // Log cache events in development
    if (config.NODE_ENV === "development") {
      this.cache.on("set", (key, value) => {
        logger.debug("Cache set", { key, ttl: this.ttl });
      });

      this.cache.on("expired", (key, value) => {
        logger.debug("Cache expired", { key });
      });

      this.cache.on("del", (key, value) => {
        logger.debug("Cache deleted", { key });
      });
    }

    logger.info("Cache manager initialized", {
      ttl: this.ttl,
      checkPeriod: this.ttl * 0.2,
    });
  }

  get<T>(key: string): T | undefined {
    const value = this.cache.get<T>(key);
    if (value !== undefined) {
      logger.debug("Cache hit", { key });
    } else {
      logger.debug("Cache miss", { key });
    }
    return value;
  }

  set<T>(key: string, value: T, customTtl?: number): boolean {
    const ttl = customTtl || this.ttl;
    const success = this.cache.set(key, value, ttl);
    logger.debug("Cache set", { key, success, ttl });
    return success;
  }

  del(key: string): number {
    const deleted = this.cache.del(key);
    logger.debug("Cache delete", { key, deleted });
    return deleted;
  }

  flush(): void {
    this.cache.flushAll();
    logger.info("Cache flushed");
  }

  keys(): string[] {
    return this.cache.keys();
  }

  getStats() {
    const stats = this.cache.getStats();
    return {
      keys: stats.keys,
      hits: stats.hits,
      misses: stats.misses,
      ksize: stats.ksize,
      vsize: stats.vsize,
    };
  }

  // Specific cache methods for different data types
  cacheCategories<T>(data: T): boolean {
    return this.set("categories", data, this.ttl * 24); // Cache for 24 hours
  }

  getCachedCategories<T>(): T | undefined {
    return this.get<T>("categories");
  }

  cacheEquipment<T>(data: T): boolean {
    return this.set("equipment", data, this.ttl * 24); // Cache for 24 hours
  }

  getCachedEquipment<T>(): T | undefined {
    return this.get<T>("equipment");
  }

  cacheMuscles<T>(data: T): boolean {
    return this.set("muscles", data, this.ttl * 24); // Cache for 24 hours
  }

  getCachedMuscles<T>(): T | undefined {
    return this.get<T>("muscles");
  }

  cacheExerciseInfo<T>(exerciseId: number, data: T): boolean {
    return this.set(`exercise_info_${exerciseId}`, data, this.ttl * 4); // Cache for 4 hours
  }

  getCachedExerciseInfo<T>(exerciseId: number): T | undefined {
    return this.get<T>(`exercise_info_${exerciseId}`);
  }

  cacheExerciseSearch<T>(searchKey: string, data: T): boolean {
    return this.set(`search_${searchKey}`, data, this.ttl); // Cache for 1 hour
  }

  getCachedExerciseSearch<T>(searchKey: string): T | undefined {
    return this.get<T>(`search_${searchKey}`);
  }

  // Helper method to create cache keys
  static createSearchKey(params: Record<string, any>): string {
    const sortedKeys = Object.keys(params).sort();
    const keyParts = sortedKeys.map((key) => `${key}:${params[key]}`);
    return keyParts.join("|");
  }

  // Clear all exercise-related caches (useful for testing)
  clearExerciseCaches(): void {
    const keys = this.keys();
    const exerciseKeys = keys.filter(
      (key) => key.startsWith("exercise_") || key.startsWith("search_"),
    );

    if (exerciseKeys.length > 0) {
      this.cache.del(exerciseKeys);
      logger.info("Exercise caches cleared", { count: exerciseKeys.length });
    }
  }
}

// Singleton instance
export const cacheManager = new CacheManager();
