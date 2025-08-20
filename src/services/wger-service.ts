import {
  wgerApi,
  type ExerciseInfo,
  type WgerApiResponse,
} from "./wger-api.ts";
import { cacheManager } from "./cache.ts";
import {
  DataTransformer,
  type StandardExerciseResponse,
  type StandardCategoryResponse,
  type StandardEquipmentResponse,
  type StandardMuscleResponse,
} from "./data-transformer.ts";
import { getConfig } from "../config.ts";
import { logger } from "../logger.ts";

export interface SearchExercisesParams {
  query?: string;
  category?: string;
  muscle?: string;
  equipment?: string;
  limit?: number;
  language?: string;
}

export interface ExerciseSearchResult {
  exercises: StandardExerciseResponse[];
  total_found: number;
  search_params: SearchExercisesParams;
}

class WgerService {
  private config = getConfig();

  /**
   * Search exercises with various filters
   */
  async searchExercises(
    params: SearchExercisesParams = {},
  ): Promise<ExerciseSearchResult> {
    const searchParams = {
      limit: this.config.DEFAULT_EXERCISE_LIMIT,
      language: this.config.DEFAULT_LANGUAGE,
      ...params,
    };

    logger.info("Searching exercises", { searchParams });

    // Create cache key
    const cacheKey = DataTransformer.createSearchCacheKey(searchParams);

    // Try to get from cache first
    const cached =
      cacheManager.getCachedExerciseSearch<ExerciseSearchResult>(cacheKey);
    if (cached) {
      logger.info("Returning cached exercise search results", { cacheKey });
      return cached;
    }

    try {
      // Get exercise info with basic filtering
      const apiParams: any = {
        limit: Math.min(searchParams.limit! * 3, 300), // Get more to account for filtering
      };

      const response = await wgerApi.getExerciseInfo(apiParams);

      // Transform all exercises
      const transformedExercises = response.results.map((exercise) =>
        DataTransformer.transformExerciseInfo(exercise, searchParams.language),
      );

      // Apply client-side filtering
      const filteredExercises = DataTransformer.filterExercises(
        transformedExercises,
        {
          query: searchParams.query,
          category: searchParams.category,
          muscle: searchParams.muscle,
          equipment: searchParams.equipment,
        },
      );

      // Limit results
      const limitedExercises = filteredExercises.slice(0, searchParams.limit);

      const result: ExerciseSearchResult = {
        exercises: limitedExercises,
        total_found: filteredExercises.length,
        search_params: searchParams,
      };

      // Cache the result
      cacheManager.cacheExerciseSearch(cacheKey, result);

      logger.info("Exercise search completed", {
        totalFound: result.total_found,
        returned: result.exercises.length,
      });

      return result;
    } catch (error) {
      logger.error("Exercise search failed", {
        searchParams,
        error: error instanceof Error ? error.message : error,
      });
      throw new Error(
        `Exercise search failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Get detailed information about a specific exercise
   */
  async getExerciseDetails(
    exerciseId: number,
    options: {
      language?: string;
      include_images?: boolean;
      include_variations?: boolean;
    } = {},
  ): Promise<StandardExerciseResponse> {
    const { language = this.config.DEFAULT_LANGUAGE } = options;

    logger.info("Getting exercise details", { exerciseId, options });

    // Try cache first
    const cached =
      cacheManager.getCachedExerciseInfo<StandardExerciseResponse>(exerciseId);
    if (cached) {
      logger.info("Returning cached exercise details", { exerciseId });
      return cached;
    }

    try {
      const exerciseInfo = await wgerApi.getExerciseInfoById(exerciseId);
      const transformed = DataTransformer.transformExerciseInfo(
        exerciseInfo,
        language,
      );

      // Optionally remove images or variations based on options
      if (!options.include_images) {
        delete transformed.images;
      }
      if (!options.include_variations) {
        delete transformed.variations;
      }

      // Cache the result
      cacheManager.cacheExerciseInfo(exerciseId, transformed);

      logger.info("Exercise details retrieved", {
        exerciseId,
        name: transformed.name,
      });

      return transformed;
    } catch (error) {
      logger.error("Failed to get exercise details", {
        exerciseId,
        error: error instanceof Error ? error.message : error,
      });
      throw new Error(
        `Failed to get exercise details: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Get all available exercise categories
   */
  async getCategories(): Promise<StandardCategoryResponse[]> {
    logger.info("Getting exercise categories");

    // Try cache first
    const cached =
      cacheManager.getCachedCategories<StandardCategoryResponse[]>();
    if (cached) {
      logger.info("Returning cached categories");
      return cached;
    }

    try {
      const response = await wgerApi.getCategories();
      const transformed = DataTransformer.transformCategories(response.results);

      // Cache for 24 hours (static data)
      cacheManager.cacheCategories(transformed);

      logger.info("Categories retrieved", { count: transformed.length });

      return transformed;
    } catch (error) {
      logger.error("Failed to get categories", {
        error: error instanceof Error ? error.message : error,
      });
      throw new Error(
        `Failed to get categories: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Get all available equipment types
   */
  async getEquipment(): Promise<StandardEquipmentResponse[]> {
    logger.info("Getting equipment types");

    // Try cache first
    const cached =
      cacheManager.getCachedEquipment<StandardEquipmentResponse[]>();
    if (cached) {
      logger.info("Returning cached equipment");
      return cached;
    }

    try {
      const response = await wgerApi.getEquipment();
      const transformed = DataTransformer.transformEquipment(response.results);

      // Cache for 24 hours (static data)
      cacheManager.cacheEquipment(transformed);

      logger.info("Equipment retrieved", { count: transformed.length });

      return transformed;
    } catch (error) {
      logger.error("Failed to get equipment", {
        error: error instanceof Error ? error.message : error,
      });
      throw new Error(
        `Failed to get equipment: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Get all available muscle groups
   */
  async getMuscles(): Promise<StandardMuscleResponse[]> {
    logger.info("Getting muscle groups");

    // Try cache first
    const cached = cacheManager.getCachedMuscles<StandardMuscleResponse[]>();
    if (cached) {
      logger.info("Returning cached muscles");
      return cached;
    }

    try {
      const response = await wgerApi.getMuscles();
      const transformed = DataTransformer.transformMuscles(response.results);

      // Cache for 24 hours (static data)
      cacheManager.cacheMuscles(transformed);

      logger.info("Muscles retrieved", { count: transformed.length });

      return transformed;
    } catch (error) {
      logger.error("Failed to get muscles", {
        error: error instanceof Error ? error.message : error,
      });
      throw new Error(
        `Failed to get muscles: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Get exercises that can be performed with specific equipment
   */
  async getExercisesByEquipment(
    equipmentNames: string[],
    options: {
      muscle_focus?: string[];
      exclude_bodyweight?: boolean;
      limit?: number;
    } = {},
  ): Promise<ExerciseSearchResult> {
    const { limit = this.config.DEFAULT_EXERCISE_LIMIT } = options;

    logger.info("Getting exercises by equipment", { equipmentNames, options });

    try {
      // First get all available equipment to map names to IDs
      const allEquipment = await this.getEquipment();
      const equipmentMap = new Map(
        allEquipment.map((eq) => [eq.name.toLowerCase(), eq.id]),
      );

      // Find matching equipment IDs
      const matchingEquipmentIds: number[] = [];
      for (const equipmentName of equipmentNames) {
        const equipmentId = equipmentMap.get(equipmentName.toLowerCase());
        if (equipmentId) {
          matchingEquipmentIds.push(equipmentId);
        }
      }

      if (matchingEquipmentIds.length === 0) {
        logger.warn("No matching equipment found", { equipmentNames });
        return {
          exercises: [],
          total_found: 0,
          search_params: { equipment: equipmentNames.join(", "), limit },
        };
      }

      // Search for exercises with any of the matching equipment
      const searchPromises = matchingEquipmentIds.map((equipmentId) =>
        wgerApi.getExercises({ equipment: equipmentId, limit: 100 }),
      );

      const responses = await Promise.all(searchPromises);

      // Combine and deduplicate exercises
      const exerciseIds = new Set<number>();
      responses.forEach((response) => {
        response.results.forEach((exercise) => {
          exerciseIds.add(exercise.id);
        });
      });

      // Get detailed info for all found exercises
      const exerciseInfoPromises = Array.from(exerciseIds)
        .slice(0, limit * 2)
        .map((id) => this.getExerciseDetails(id));

      const exercises = await Promise.all(exerciseInfoPromises);

      // Filter by muscle focus if specified
      let filteredExercises = exercises;
      if (options.muscle_focus && options.muscle_focus.length > 0) {
        filteredExercises = exercises.filter((exercise) =>
          options.muscle_focus!.some(
            (muscle) =>
              exercise.primary_muscles.some((pm) =>
                pm.toLowerCase().includes(muscle.toLowerCase()),
              ) ||
              exercise.secondary_muscles.some((sm) =>
                sm.toLowerCase().includes(muscle.toLowerCase()),
              ),
          ),
        );
      }

      // Exclude bodyweight if requested
      if (options.exclude_bodyweight) {
        filteredExercises = filteredExercises.filter(
          (exercise) =>
            !exercise.equipment.some(
              (eq) =>
                eq.toLowerCase().includes("none") ||
                eq.toLowerCase().includes("bodyweight"),
            ),
        );
      }

      const result: ExerciseSearchResult = {
        exercises: filteredExercises.slice(0, limit),
        total_found: filteredExercises.length,
        search_params: { equipment: equipmentNames.join(", "), limit },
      };

      logger.info("Equipment-based search completed", {
        equipmentNames,
        totalFound: result.total_found,
        returned: result.exercises.length,
      });

      return result;
    } catch (error) {
      logger.error("Equipment-based search failed", {
        equipmentNames,
        error: error instanceof Error ? error.message : error,
      });
      throw new Error(
        `Equipment-based search failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Get service health and stats
   */
  getServiceStats() {
    const cacheStats = cacheManager.getStats();

    return {
      cache: cacheStats,
      config: {
        wger_api_url: this.config.WGER_API_BASE_URL,
        default_language: this.config.DEFAULT_LANGUAGE,
        cache_ttl: this.config.CACHE_TTL_SECONDS,
        default_limit: this.config.DEFAULT_EXERCISE_LIMIT,
      },
    };
  }

  /**
   * Clear all caches (useful for testing)
   */
  clearCaches(): void {
    cacheManager.flush();
    logger.info("All caches cleared");
  }
}

// Singleton instance
export const wgerService = new WgerService();
