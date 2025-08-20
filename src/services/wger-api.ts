import { getConfig } from "../config.ts";
import { logger } from "../logger.ts";

export interface WgerApiResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Exercise {
  id: number;
  uuid: string;
  created: string;
  last_update: string;
  category: number;
  muscles: number[];
  muscles_secondary: number[];
  equipment: number[];
  variations: number | null;
  license_author: string | null;
}

export interface ExerciseInfo {
  id: number;
  uuid: string;
  created: string;
  last_update: string;
  last_update_global: string;
  category: {
    id: number;
    name: string;
  };
  muscles: Array<{
    id: number;
    name: string;
    name_en: string;
    is_front: boolean;
    image_url_main: string;
    image_url_secondary: string;
  }>;
  muscles_secondary: Array<{
    id: number;
    name: string;
    name_en: string;
    is_front: boolean;
    image_url_main: string;
    image_url_secondary: string;
  }>;
  equipment: Array<{
    id: number;
    name: string;
  }>;
  license: {
    id: number;
    full_name: string;
    short_name: string;
    url: string;
  };
  license_author: string | null;
  images: Array<{
    id: number;
    uuid: string;
    exercise: number;
    exercise_uuid: string;
    image: string;
    is_main: boolean;
    style: string;
    license: number;
    license_title: string;
    license_object_url: string;
    license_author: string | null;
    license_author_url: string;
    license_derivative_source_url: string;
    author_history: string[];
  }>;
  translations: Array<{
    id: number;
    uuid: string;
    name: string;
    exercise: number;
    description: string;
    created: string;
    language: number;
    aliases: Array<{
      id: number;
      uuid: string;
      alias: string;
    }>;
    notes: Array<{
      id: number;
      uuid: string;
      translation: number;
      comment: string;
    }>;
    license: number;
    license_title: string;
    license_object_url: string;
    license_author: string | null;
    license_author_url: string;
    license_derivative_source_url: string;
    author_history: string[];
  }>;
  variations: number | null;
  videos: any[];
  author_history: string[];
  total_authors_history: string[];
}

export interface ExerciseCategory {
  id: number;
  name: string;
}

export interface Equipment {
  id: number;
  name: string;
}

export interface Muscle {
  id: number;
  name: string;
  name_en: string;
  is_front: boolean;
  image_url_main: string;
  image_url_secondary: string;
}

export interface ExerciseTranslation {
  id: number;
  uuid: string;
  name: string;
  exercise: number;
  description: string;
  created: string;
  language: number;
  license_author: string | null;
}

// Rate limiting state
class RateLimiter {
  private requests: number[] = [];
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number, windowMs: number = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  canMakeRequest(): boolean {
    const now = Date.now();
    // Remove requests older than the window
    this.requests = this.requests.filter((time) => now - time < this.windowMs);

    return this.requests.length < this.maxRequests;
  }

  recordRequest(): void {
    this.requests.push(Date.now());
  }

  getWaitTime(): number {
    if (this.requests.length === 0) return 0;
    const oldestRequest = Math.min(...this.requests);
    return Math.max(0, this.windowMs - (Date.now() - oldestRequest));
  }
}

class WgerApiClient {
  private baseUrl: string;
  private rateLimiter: RateLimiter;

  constructor() {
    const config = getConfig();
    this.baseUrl = config.WGER_API_BASE_URL;
    this.rateLimiter = new RateLimiter(config.MAX_API_REQUESTS_PER_MINUTE);
  }

  private async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async makeRequest<T>(
    endpoint: string,
    params?: Record<string, string>,
  ): Promise<T> {
    // Check rate limiting
    if (!this.rateLimiter.canMakeRequest()) {
      const waitTime = this.rateLimiter.getWaitTime();
      logger.warn("Rate limit reached, waiting", { waitTime });
      await this.delay(waitTime);
    }

    const url = new URL(endpoint, this.baseUrl);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    logger.info("Making API request", { url: url.toString() });

    try {
      this.rateLimiter.recordRequest();

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "swole-mcp-server/1.0.0",
        },
      });

      if (!response.ok) {
        throw new Error(
          `HTTP error! status: ${response.status} - ${response.statusText}`,
        );
      }

      const data = (await response.json()) as T;
      logger.debug("API response received", {
        endpoint,
        status: response.status,
        dataKeys:
          typeof data === "object" && data !== null ? Object.keys(data) : [],
      });

      return data;
    } catch (error) {
      logger.error("API request failed", {
        endpoint,
        error: error instanceof Error ? error.message : error,
      });
      throw error;
    }
  }

  async getExercises(params?: {
    limit?: number;
    offset?: number;
    category?: number;
    equipment?: number;
  }): Promise<WgerApiResponse<Exercise>> {
    const queryParams: Record<string, string> = {};

    if (params?.limit) queryParams.limit = params.limit.toString();
    if (params?.offset) queryParams.offset = params.offset.toString();
    if (params?.category) queryParams.category = params.category.toString();
    if (params?.equipment) queryParams.equipment = params.equipment.toString();

    return this.makeRequest<WgerApiResponse<Exercise>>(
      "exercise/",
      queryParams,
    );
  }

  async getExerciseInfo(params?: {
    limit?: number;
    offset?: number;
    language?: string;
  }): Promise<WgerApiResponse<ExerciseInfo>> {
    const queryParams: Record<string, string> = {};

    if (params?.limit) queryParams.limit = params.limit.toString();
    if (params?.offset) queryParams.offset = params.offset.toString();
    if (params?.language) queryParams.language = params.language;

    return this.makeRequest<WgerApiResponse<ExerciseInfo>>(
      "exerciseinfo/",
      queryParams,
    );
  }

  async getExerciseInfoById(id: number): Promise<ExerciseInfo> {
    return this.makeRequest<ExerciseInfo>(`exerciseinfo/${id}/`);
  }

  async getCategories(): Promise<WgerApiResponse<ExerciseCategory>> {
    return this.makeRequest<WgerApiResponse<ExerciseCategory>>(
      "exercisecategory/",
    );
  }

  async getEquipment(): Promise<WgerApiResponse<Equipment>> {
    return this.makeRequest<WgerApiResponse<Equipment>>("equipment/");
  }

  async getMuscles(): Promise<WgerApiResponse<Muscle>> {
    return this.makeRequest<WgerApiResponse<Muscle>>("muscle/");
  }

  async getTranslations(params?: {
    limit?: number;
    offset?: number;
    exercise?: number;
    language?: number;
  }): Promise<WgerApiResponse<ExerciseTranslation>> {
    const queryParams: Record<string, string> = {};

    if (params?.limit) queryParams.limit = params.limit.toString();
    if (params?.offset) queryParams.offset = params.offset.toString();
    if (params?.exercise) queryParams.exercise = params.exercise.toString();
    if (params?.language) queryParams.language = params.language.toString();

    return this.makeRequest<WgerApiResponse<ExerciseTranslation>>(
      "exercise-translation/",
      queryParams,
    );
  }

  // Helper method to get all results from paginated endpoint
  async getAllResults<T>(
    requestFn: (params: {
      limit: number;
      offset: number;
    }) => Promise<WgerApiResponse<T>>,
    maxResults?: number,
  ): Promise<T[]> {
    const allResults: T[] = [];
    let offset = 0;
    const limit = 100; // Maximum allowed by API

    while (true) {
      const response = await requestFn({ limit, offset });
      allResults.push(...response.results);

      // Check if we've reached the maximum results limit
      if (maxResults && allResults.length >= maxResults) {
        return allResults.slice(0, maxResults);
      }

      // Check if there are more results
      if (!response.next) {
        break;
      }

      offset += limit;
    }

    return allResults;
  }
}

// Singleton instance
export const wgerApi = new WgerApiClient();
