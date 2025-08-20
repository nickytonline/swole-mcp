import {
  type ExerciseInfo,
  type Muscle,
  type ExerciseCategory,
  type Equipment,
} from "./wger-api.ts";
import { logger } from "../logger.ts";

// Standard response interfaces for our MCP tools
export interface StandardExerciseResponse {
  id: number;
  name: string;
  category: string;
  description: string;
  instructions: string[];
  primary_muscles: string[];
  secondary_muscles: string[];
  equipment: string[];
  difficulty: "beginner" | "intermediate" | "advanced";
  images?: string[];
  variations?: number[];
  tips: string[];
}

export interface StandardCategoryResponse {
  id: number;
  name: string;
  exercise_count?: number;
}

export interface StandardEquipmentResponse {
  id: number;
  name: string;
  exercise_count?: number;
}

export interface StandardMuscleResponse {
  id: number;
  name: string;
  name_en: string;
  is_front: boolean;
  image_url_main: string;
  image_url_secondary: string;
  exercise_count?: number;
}

export class DataTransformer {
  /**
   * Transform wger ExerciseInfo to our standard format
   */
  static transformExerciseInfo(
    exerciseInfo: ExerciseInfo,
    preferredLanguage = "en",
  ): StandardExerciseResponse {
    // Find the best translation for the preferred language
    const translation = this.findBestTranslation(
      exerciseInfo.translations,
      preferredLanguage,
    );

    // Extract difficulty level (simplified logic for now)
    const difficulty = this.inferDifficulty(exerciseInfo);

    // Transform muscle arrays
    const primaryMuscles = exerciseInfo.muscles
      .map((muscle) => muscle.name_en || muscle.name)
      .filter(Boolean);

    const secondaryMuscles = exerciseInfo.muscles_secondary
      .map((muscle) => muscle.name_en || muscle.name)
      .filter(Boolean);

    // Extract equipment names
    const equipment = exerciseInfo.equipment.map((eq) => eq.name);

    // Parse instructions from description
    const instructions = this.parseInstructions(translation?.description || "");

    // Extract images
    const images = exerciseInfo.images
      .filter((img) => img.image)
      .map((img) => img.image)
      .filter(Boolean);

    // Generate tips from notes and aliases
    const tips = this.generateTips(exerciseInfo, translation);

    return {
      id: exerciseInfo.id,
      name: translation?.name || `Exercise ${exerciseInfo.id}`,
      category: exerciseInfo.category.name,
      description: this.cleanDescription(translation?.description || ""),
      instructions,
      primary_muscles: primaryMuscles,
      secondary_muscles: secondaryMuscles,
      equipment,
      difficulty,
      images: images.length > 0 ? images : undefined,
      variations: exerciseInfo.variations
        ? [exerciseInfo.variations]
        : undefined,
      tips,
    };
  }

  /**
   * Transform wger categories to standard format
   */
  static transformCategories(
    categories: ExerciseCategory[],
  ): StandardCategoryResponse[] {
    return categories.map((category) => ({
      id: category.id,
      name: category.name,
    }));
  }

  /**
   * Transform wger equipment to standard format
   */
  static transformEquipment(
    equipment: Equipment[],
  ): StandardEquipmentResponse[] {
    return equipment.map((eq) => ({
      id: eq.id,
      name: eq.name,
    }));
  }

  /**
   * Transform wger muscles to standard format
   */
  static transformMuscles(muscles: Muscle[]): StandardMuscleResponse[] {
    return muscles.map((muscle) => ({
      id: muscle.id,
      name: muscle.name,
      name_en: muscle.name_en,
      is_front: muscle.is_front,
      image_url_main: muscle.image_url_main,
      image_url_secondary: muscle.image_url_secondary,
    }));
  }

  /**
   * Find the best translation for the given language preference
   */
  private static findBestTranslation(
    translations: ExerciseInfo["translations"],
    preferredLanguage: string,
  ) {
    if (!translations || translations.length === 0) {
      return null;
    }

    // Language ID mapping (from wger API observation)
    const languageMap: Record<string, number> = {
      en: 2, // English
      de: 1, // German
      es: 4, // Spanish
      it: 13, // Italian
      fr: 12, // French
    };

    const preferredLangId = languageMap[preferredLanguage.toLowerCase()];

    // First, try to find translation in preferred language
    if (preferredLangId) {
      const preferredTranslation = translations.find(
        (t) => t.language === preferredLangId,
      );
      if (preferredTranslation) {
        return preferredTranslation;
      }
    }

    // Fallback to English if available
    const englishTranslation = translations.find((t) => t.language === 2);
    if (englishTranslation) {
      return englishTranslation;
    }

    // Last resort: return first available translation
    return translations[0];
  }

  /**
   * Infer difficulty level from exercise data
   */
  private static inferDifficulty(
    exerciseInfo: ExerciseInfo,
  ): "beginner" | "intermediate" | "advanced" {
    // Simple heuristic based on equipment and muscle complexity
    const equipmentCount = exerciseInfo.equipment.length;
    const muscleCount =
      exerciseInfo.muscles.length + exerciseInfo.muscles_secondary.length;

    // Check for complex equipment
    const complexEquipment = exerciseInfo.equipment.some(
      (eq) =>
        eq.name.toLowerCase().includes("barbell") ||
        eq.name.toLowerCase().includes("kettlebell") ||
        eq.name.toLowerCase().includes("pull-up"),
    );

    // Check for bodyweight exercises
    const isBodyweight = exerciseInfo.equipment.some(
      (eq) =>
        eq.name.toLowerCase().includes("none") ||
        eq.name.toLowerCase().includes("bodyweight"),
    );

    // Check exercise name for difficulty indicators
    const name = exerciseInfo.translations?.[0]?.name?.toLowerCase() || "";
    const advancedKeywords = [
      "advanced",
      "handstand",
      "pistol",
      "one-arm",
      "single-arm",
      "commando",
    ];
    const beginnerKeywords = ["wall", "assisted", "modified", "incline"];

    if (advancedKeywords.some((keyword) => name.includes(keyword))) {
      return "advanced";
    }

    if (beginnerKeywords.some((keyword) => name.includes(keyword))) {
      return "beginner";
    }

    // Heuristic-based classification
    if (complexEquipment || muscleCount > 4) {
      return "advanced";
    } else if (isBodyweight && muscleCount <= 2) {
      return "beginner";
    } else {
      return "intermediate";
    }
  }

  /**
   * Parse instructions from HTML description
   */
  private static parseInstructions(description: string): string[] {
    if (!description) return [];

    // Remove HTML tags
    const cleanText = description.replace(/<[^>]*>/g, "");

    // Split by common delimiters
    const steps = cleanText
      .split(/\d+\.\s*|\n\s*|\.\s*(?=[A-Z])/)
      .map((step) => step.trim())
      .filter((step) => step.length > 10); // Filter out very short fragments

    return steps.length > 0 ? steps : [cleanText.trim()];
  }

  /**
   * Clean HTML from description
   */
  private static cleanDescription(description: string): string {
    return description
      .replace(/<[^>]*>/g, "") // Remove HTML tags
      .replace(/\s+/g, " ") // Normalize whitespace
      .trim();
  }

  /**
   * Generate helpful tips from exercise data
   */
  private static generateTips(
    exerciseInfo: ExerciseInfo,
    translation: any,
  ): string[] {
    const tips: string[] = [];

    // Add tips based on muscle groups
    if (exerciseInfo.muscles.length > 1) {
      tips.push(
        "This is a compound exercise that works multiple muscle groups simultaneously.",
      );
    }

    // Add equipment-specific tips
    const equipmentNames = exerciseInfo.equipment.map((eq) =>
      eq.name.toLowerCase(),
    );
    if (equipmentNames.includes("barbell")) {
      tips.push(
        "Ensure proper barbell grip and maintain good form throughout the movement.",
      );
    }
    if (equipmentNames.includes("dumbbell")) {
      tips.push("Control the weight throughout the full range of motion.");
    }
    if (
      equipmentNames.some(
        (name) => name.includes("none") || name.includes("bodyweight"),
      )
    ) {
      tips.push(
        "Focus on proper form and controlled movement since this is a bodyweight exercise.",
      );
    }

    // Add tips from notes if available
    if (translation?.notes && translation.notes.length > 0) {
      translation.notes.forEach((note: any) => {
        if (note.comment && note.comment.trim()) {
          tips.push(note.comment.trim());
        }
      });
    }

    return tips;
  }

  /**
   * Create a search-friendly key for caching
   */
  static createSearchCacheKey(params: {
    query?: string;
    category?: string;
    muscle?: string;
    equipment?: string;
    limit?: number;
    language?: string;
  }): string {
    const keys = Object.keys(params)
      .sort()
      .map((key) => `${key}:${params[key as keyof typeof params]}`)
      .join("|");

    return `search_${Buffer.from(keys).toString("base64").slice(0, 32)}`;
  }

  /**
   * Filter exercises by search criteria
   */
  static filterExercises(
    exercises: StandardExerciseResponse[],
    filters: {
      query?: string;
      category?: string;
      muscle?: string;
      equipment?: string;
    },
  ): StandardExerciseResponse[] {
    let filtered = [...exercises];

    if (filters.query) {
      const query = filters.query.toLowerCase();
      filtered = filtered.filter(
        (exercise) =>
          exercise.name.toLowerCase().includes(query) ||
          exercise.description.toLowerCase().includes(query) ||
          exercise.instructions.some((instruction) =>
            instruction.toLowerCase().includes(query),
          ),
      );
    }

    if (filters.category) {
      const category = filters.category.toLowerCase();
      filtered = filtered.filter((exercise) =>
        exercise.category.toLowerCase().includes(category),
      );
    }

    if (filters.muscle) {
      const muscle = filters.muscle.toLowerCase();
      filtered = filtered.filter(
        (exercise) =>
          exercise.primary_muscles.some((m) =>
            m.toLowerCase().includes(muscle),
          ) ||
          exercise.secondary_muscles.some((m) =>
            m.toLowerCase().includes(muscle),
          ),
      );
    }

    if (filters.equipment) {
      const equipment = filters.equipment.toLowerCase();
      filtered = filtered.filter((exercise) =>
        exercise.equipment.some((eq) => eq.toLowerCase().includes(equipment)),
      );
    }

    logger.debug("Filtered exercises", {
      originalCount: exercises.length,
      filteredCount: filtered.length,
      filters,
    });

    return filtered;
  }
}
