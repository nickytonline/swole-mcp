import { z } from "zod";
import { createTextResult } from "../lib/utils.ts";
import { logger } from "../logger.ts";
import { wgerService } from "../services/wger-service.ts";

// Input validation schemas
const searchExercisesSchema = z.object({
  query: z
    .string()
    .optional()
    .describe("Free text search for exercise names or descriptions"),
  category: z
    .string()
    .optional()
    .describe(
      "Exercise category (e.g., 'arms', 'legs', 'chest', 'back', 'shoulders', 'abs', 'cardio', 'calves')",
    ),
  muscle: z
    .string()
    .optional()
    .describe(
      "Target muscle group (e.g., 'biceps', 'chest', 'quads', 'glutes')",
    ),
  equipment: z
    .string()
    .optional()
    .describe(
      "Required equipment (e.g., 'barbell', 'dumbbell', 'kettlebell', 'bodyweight')",
    ),
  limit: z
    .number()
    .min(1)
    .max(50)
    .optional()
    .describe("Maximum number of exercises to return (default: 10)"),
  language: z
    .string()
    .optional()
    .describe("Preferred language for exercise content (default: 'en')"),
});

const getExerciseDetailsSchema = z.object({
  exercise_id: z.number().describe("Unique exercise ID from wger database"),
  language: z
    .string()
    .optional()
    .describe("Preferred language for exercise content (default: 'en')"),
  include_images: z
    .boolean()
    .optional()
    .describe("Include exercise images in response (default: true)"),
  include_variations: z
    .boolean()
    .optional()
    .describe("Include exercise variations in response (default: true)"),
});

const getEquipmentExercisesSchema = z.object({
  equipment: z
    .array(z.string())
    .describe(
      "List of available equipment (e.g., ['barbell', 'dumbbell', 'bench'])",
    ),
  muscle_focus: z
    .array(z.string())
    .optional()
    .describe("Optional muscle groups to focus on"),
  exclude_bodyweight: z
    .boolean()
    .optional()
    .describe("Exclude bodyweight exercises (default: false)"),
  limit: z
    .number()
    .min(1)
    .max(50)
    .optional()
    .describe("Maximum number of exercises to return (default: 10)"),
});

type SearchExercisesArgs = z.infer<typeof searchExercisesSchema>;
type GetExerciseDetailsArgs = z.infer<typeof getExerciseDetailsSchema>;
type GetEquipmentExercisesArgs = z.infer<typeof getEquipmentExercisesSchema>;

/**
 * Search exercises tool - Find exercises based on various criteria
 */
export const searchExercisesTool = {
  name: "search_exercises",
  description:
    "Search for exercises based on criteria like muscle groups, equipment, or exercise type. Perfect for finding specific exercises or discovering new ones for your workout routine.",
  inputSchema: searchExercisesSchema,
  handler: async (args: SearchExercisesArgs) => {
    logger.info("Executing search_exercises tool", { args });

    try {
      const result = await wgerService.searchExercises({
        query: args.query,
        category: args.category,
        muscle: args.muscle,
        equipment: args.equipment,
        limit: args.limit,
        language: args.language,
      });

      return createTextResult({
        search_summary: {
          total_found: result.total_found,
          returned: result.exercises.length,
          search_criteria: result.search_params,
        },
        exercises: result.exercises.map((exercise) => ({
          id: exercise.id,
          name: exercise.name,
          category: exercise.category,
          description: exercise.description,
          primary_muscles: exercise.primary_muscles,
          secondary_muscles: exercise.secondary_muscles,
          equipment: exercise.equipment,
          difficulty: exercise.difficulty,
          instructions: exercise.instructions,
          tips: exercise.tips,
        })),
      });
    } catch (error) {
      logger.error("search_exercises tool failed", {
        args,
        error: error instanceof Error ? error.message : error,
      });

      return createTextResult({
        error: "Failed to search exercises",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
        suggestions: [
          "Try simplifying your search criteria",
          "Check if the category, muscle, or equipment names are spelled correctly",
          "Try searching without filters first to see available exercises",
        ],
      });
    }
  },
};

/**
 * Get exercise details tool - Get comprehensive information about a specific exercise
 */
export const getExerciseDetailsTool = {
  name: "get_exercise_details",
  description:
    "Get detailed information about a specific exercise including instructions, muscle groups, equipment, images, and helpful tips. Use the exercise ID from search results.",
  inputSchema: getExerciseDetailsSchema,
  handler: async (args: GetExerciseDetailsArgs) => {
    logger.info("Executing get_exercise_details tool", { args });

    try {
      const exercise = await wgerService.getExerciseDetails(args.exercise_id, {
        language: args.language,
        include_images: args.include_images,
        include_variations: args.include_variations,
      });

      return createTextResult({
        exercise: {
          id: exercise.id,
          name: exercise.name,
          category: exercise.category,
          description: exercise.description,
          instructions: exercise.instructions,
          primary_muscles: exercise.primary_muscles,
          secondary_muscles: exercise.secondary_muscles,
          equipment: exercise.equipment,
          difficulty: exercise.difficulty,
          images: exercise.images,
          variations: exercise.variations,
          tips: exercise.tips,
        },
        muscle_analysis: {
          total_muscles_worked:
            exercise.primary_muscles.length + exercise.secondary_muscles.length,
          muscle_groups: [
            ...new Set([
              ...exercise.primary_muscles,
              ...exercise.secondary_muscles,
            ]),
          ],
          is_compound: exercise.primary_muscles.length > 1,
          is_isolation: exercise.primary_muscles.length === 1,
        },
      });
    } catch (error) {
      logger.error("get_exercise_details tool failed", {
        args,
        error: error instanceof Error ? error.message : error,
      });

      return createTextResult({
        error: "Failed to get exercise details",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
        suggestions: [
          "Verify the exercise ID is correct",
          "Try searching for exercises first to get valid IDs",
          "Check your network connection",
        ],
      });
    }
  },
};

/**
 * List categories tool - Get all available exercise categories
 */
export const listCategoriesTool = {
  name: "list_categories",
  description:
    "Get all available exercise categories like Arms, Legs, Chest, Back, etc. Useful for understanding what types of exercises are available.",
  inputSchema: {},
  handler: async () => {
    logger.info("Executing list_categories tool");

    try {
      const categories = await wgerService.getCategories();

      return createTextResult({
        total_categories: categories.length,
        categories: categories.map((category) => ({
          id: category.id,
          name: category.name,
        })),
        usage_tip:
          "Use these category names in the 'search_exercises' tool to filter by exercise type",
      });
    } catch (error) {
      logger.error("list_categories tool failed", {
        error: error instanceof Error ? error.message : error,
      });

      return createTextResult({
        error: "Failed to get exercise categories",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
      });
    }
  },
};

/**
 * List equipment tool - Get all available equipment types
 */
export const listEquipmentTool = {
  name: "list_equipment",
  description:
    "Get all available equipment types like Barbell, Dumbbell, Kettlebell, etc. Use this to see what equipment-based filtering options are available.",
  inputSchema: {},
  handler: async () => {
    logger.info("Executing list_equipment tool");

    try {
      const equipment = await wgerService.getEquipment();

      // Group equipment by type for better organization
      const bodyweightEquipment = equipment.filter(
        (eq) =>
          eq.name.toLowerCase().includes("none") ||
          eq.name.toLowerCase().includes("bodyweight"),
      );

      const freeWeights = equipment.filter(
        (eq) =>
          eq.name.toLowerCase().includes("barbell") ||
          eq.name.toLowerCase().includes("dumbbell") ||
          eq.name.toLowerCase().includes("kettlebell"),
      );

      const benches = equipment.filter((eq) =>
        eq.name.toLowerCase().includes("bench"),
      );

      const other = equipment.filter(
        (eq) =>
          !bodyweightEquipment.includes(eq) &&
          !freeWeights.includes(eq) &&
          !benches.includes(eq),
      );

      return createTextResult({
        total_equipment_types: equipment.length,
        equipment_categories: {
          bodyweight: bodyweightEquipment,
          free_weights: freeWeights,
          benches: benches,
          other: other,
        },
        all_equipment: equipment.map((eq) => ({
          id: eq.id,
          name: eq.name,
        })),
        usage_tip:
          "Use these equipment names in the 'search_exercises' or 'get_equipment_exercises' tools",
      });
    } catch (error) {
      logger.error("list_equipment tool failed", {
        error: error instanceof Error ? error.message : error,
      });

      return createTextResult({
        error: "Failed to get equipment types",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
      });
    }
  },
};

/**
 * List muscles tool - Get all available muscle groups
 */
export const listMusclesTool = {
  name: "list_muscles",
  description:
    "Get all available muscle groups with anatomical information. Useful for understanding muscle targeting and workout planning.",
  inputSchema: {},
  handler: async () => {
    logger.info("Executing list_muscles tool");

    try {
      const muscles = await wgerService.getMuscles();

      // Group muscles by front/back for better organization
      const frontMuscles = muscles.filter((muscle) => muscle.is_front);
      const backMuscles = muscles.filter((muscle) => !muscle.is_front);

      return createTextResult({
        total_muscles: muscles.length,
        muscle_groups: {
          front_muscles: frontMuscles.map((muscle) => ({
            id: muscle.id,
            name: muscle.name,
            common_name: muscle.name_en,
            anatomical_name: muscle.name,
          })),
          back_muscles: backMuscles.map((muscle) => ({
            id: muscle.id,
            name: muscle.name,
            common_name: muscle.name_en,
            anatomical_name: muscle.name,
          })),
        },
        all_muscles: muscles.map((muscle) => ({
          id: muscle.id,
          name: muscle.name,
          common_name: muscle.name_en,
          is_front: muscle.is_front,
          image_url_main: muscle.image_url_main,
          image_url_secondary: muscle.image_url_secondary,
        })),
        usage_tip:
          "Use the 'name' or 'common_name' in search_exercises to target specific muscles",
      });
    } catch (error) {
      logger.error("list_muscles tool failed", {
        error: error instanceof Error ? error.message : error,
      });

      return createTextResult({
        error: "Failed to get muscle groups",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
      });
    }
  },
};

/**
 * Get equipment exercises tool - Find exercises based on available equipment
 */
export const getEquipmentExercisesTool = {
  name: "get_equipment_exercises",
  description:
    "Find all exercises that can be performed with specific equipment. Perfect for home workouts or when you have limited equipment available.",
  inputSchema: getEquipmentExercisesSchema,
  handler: async (args: GetEquipmentExercisesArgs) => {
    logger.info("Executing get_equipment_exercises tool", { args });

    try {
      const result = await wgerService.getExercisesByEquipment(args.equipment, {
        muscle_focus: args.muscle_focus,
        exclude_bodyweight: args.exclude_bodyweight,
        limit: args.limit,
      });

      // Analyze the equipment utilization
      const equipmentUsage = new Map<string, number>();
      result.exercises.forEach((exercise) => {
        exercise.equipment.forEach((eq) => {
          equipmentUsage.set(eq, (equipmentUsage.get(eq) || 0) + 1);
        });
      });

      // Group exercises by muscle categories
      const muscleGroups = new Map<string, typeof result.exercises>();
      result.exercises.forEach((exercise) => {
        const primaryMuscle = exercise.primary_muscles[0] || "Other";
        if (!muscleGroups.has(primaryMuscle)) {
          muscleGroups.set(primaryMuscle, []);
        }
        muscleGroups.get(primaryMuscle)!.push(exercise);
      });

      return createTextResult({
        equipment_summary: {
          requested_equipment: args.equipment,
          total_exercises_found: result.total_found,
          exercises_returned: result.exercises.length,
          equipment_utilization: Object.fromEntries(equipmentUsage),
        },
        exercises_by_muscle_group: Object.fromEntries(
          Array.from(muscleGroups.entries()).map(([muscle, exercises]) => [
            muscle,
            exercises.map((ex) => ({
              id: ex.id,
              name: ex.name,
              difficulty: ex.difficulty,
              equipment: ex.equipment,
            })),
          ]),
        ),
        all_exercises: result.exercises.map((exercise) => ({
          id: exercise.id,
          name: exercise.name,
          category: exercise.category,
          primary_muscles: exercise.primary_muscles,
          equipment: exercise.equipment,
          difficulty: exercise.difficulty,
          description: exercise.description,
        })),
        workout_suggestions:
          muscleGroups.size >= 3
            ? "You have enough exercise variety for a full-body workout!"
            : "Consider adding more equipment or bodyweight exercises for a complete routine.",
      });
    } catch (error) {
      logger.error("get_equipment_exercises tool failed", {
        args,
        error: error instanceof Error ? error.message : error,
      });

      return createTextResult({
        error: "Failed to get equipment-based exercises",
        message:
          error instanceof Error ? error.message : "Unknown error occurred",
        suggestions: [
          "Check that equipment names are spelled correctly",
          "Try using common equipment names like 'barbell', 'dumbbell', 'kettlebell'",
          "Use the 'list_equipment' tool to see all available equipment types",
        ],
      });
    }
  },
};

// Export all tools as an array for easy registration
export const swoleTools = [
  searchExercisesTool,
  getExerciseDetailsTool,
  listCategoriesTool,
  listEquipmentTool,
  listMusclesTool,
  getEquipmentExercisesTool,
];
