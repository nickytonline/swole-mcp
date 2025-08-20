# Swole MCP Server - Product Requirements Document (PRD)

## 1. Executive Summary

The **Swole MCP Server** is a Model Context Protocol (MCP) server designed to provide comprehensive fitness tools by leveraging the wger.de REST API. The server will offer intelligent exercise recommendations, workout generation, muscle group targeting, and equipment-based filtering to help users achieve their fitness goals through structured, data-driven workout planning.

## 2. Product Overview

### 2.1 Problem Statement

- Users struggle to find appropriate exercises for specific muscle groups and equipment
- Creating varied, balanced workout routines requires extensive fitness knowledge
- Lack of accessible, structured fitness data for AI assistants and fitness applications
- Need for intelligent exercise recommendations based on user constraints and goals

### 2.2 Solution

A comprehensive MCP server that provides:

- Intelligent exercise discovery and filtering
- Automated workout generation
- Muscle group targeting and analysis
- Equipment-based exercise recommendations
- Progressive workout planning capabilities

### 2.3 Target Users

- AI assistants and chat interfaces requiring fitness capabilities
- Fitness applications needing structured exercise data
- Personal trainers seeking exercise recommendations
- Developers building fitness-related tools
- Fitness enthusiasts planning workouts

## 3. Technical Architecture

### 3.1 Data Source

- **Primary API**: wger.de REST API v2 (https://wger.de/api/v2/)
- **Authentication**: Public endpoints only (no authentication required)
- **Data Format**: JSON
- **Rate Limiting**: Respectful API usage with appropriate caching

### 3.2 Core Data Models

Based on wger API analysis, key entities include:

#### Exercise Data Structure

- **Exercise ID**: Unique identifier
- **Name**: Localized exercise names (translations)
- **Description**: Detailed instructions and form cues
- **Category**: Exercise type (Arms, Legs, Chest, Back, Shoulders, Abs, Cardio, Calves)
- **Primary Muscles**: Main muscles targeted
- **Secondary Muscles**: Auxiliary muscles engaged
- **Equipment**: Required equipment (Barbell, Dumbbell, Kettlebell, etc.)
- **Difficulty Level**: Inferred from exercise complexity
- **Images**: Visual demonstration when available
- **Variations**: Related exercise variations

#### Available Categories

- Abs (ID: 10)
- Arms (ID: 8)
- Back (ID: 12)
- Calves (ID: 14)
- Cardio (ID: 15)
- Chest (ID: 11)
- Legs (ID: 9)
- Shoulders (ID: 13)

#### Available Equipment

- Barbell (ID: 1)
- Bench (ID: 8)
- Dumbbell (ID: 3)
- Gym mat (ID: 4)
- Incline bench (ID: 9)
- Kettlebell (ID: 10)
- Pull-up bar (ID: 6)
- Resistance band (ID: 11)
- SZ-Bar (ID: 2)
- Swiss Ball (ID: 5)
- None (bodyweight) (ID: 7)

#### Available Muscles

- Shoulders/Anterior deltoid (ID: 2)
- Biceps (ID: 1)
- Hamstrings (ID: 11)
- Brachialis (ID: 13)
- Calves/Gastrocnemius (ID: 7)
- Glutes (ID: 8)
- Lats (ID: 12)
- Obliquus externus abdominis (ID: 14)
- Chest/Pectoralis major (ID: 4)
- Quads (ID: 10)
- Abs/Rectus abdominis (ID: 6)
- Serratus anterior (ID: 3)
- Soleus (ID: 15)
- Trapezius (ID: 9)
- Triceps (ID: 5)

## 4. MCP Tools Specification

### 4.1 Core Tools

#### 4.1.1 `search_exercises`

**Purpose**: Find exercises based on various criteria

**Input Schema**:

```typescript
{
  query?: string;           // Free text search
  category?: string;        // Exercise category (arms, legs, chest, etc.)
  muscle?: string;          // Target muscle group
  equipment?: string;       // Available equipment
  limit?: number;          // Max results (default: 10)
  language?: string;       // Language preference (default: 'en')
}
```

**Functionality**:

- Search exercises by name or description
- Filter by category, muscle group, or equipment
- Return structured exercise data with instructions
- Combine multiple API calls (exercise + exerciseinfo + translations)

#### 4.1.2 `get_exercise_details`

**Purpose**: Get comprehensive details for a specific exercise

**Input Schema**:

```typescript
{
  exercise_id: number;      // Exercise ID
  language?: string;        // Language preference (default: 'en')
  include_images?: boolean; // Include exercise images (default: true)
  include_variations?: boolean; // Include exercise variations (default: true)
}
```

**Functionality**:

- Fetch complete exercise information
- Include images, variations, and detailed instructions
- Provide muscle activation details
- Equipment requirements and setup instructions

#### 4.1.3 `generate_workout`

**Purpose**: Create a structured workout routine

**Input Schema**:

```typescript
{
  target_muscles?: string[]; // Muscle groups to focus on
  equipment?: string[];      // Available equipment
  workout_type?: string;     // 'strength', 'cardio', 'full-body', 'upper', 'lower'
  duration?: number;         // Target workout duration in minutes
  difficulty?: string;       // 'beginner', 'intermediate', 'advanced'
  exercise_count?: number;   // Target number of exercises
  avoid_exercises?: number[]; // Exercise IDs to exclude
}
```

**Functionality**:

- Generate balanced workout routines
- Ensure proper muscle group coverage
- Consider equipment constraints
- Provide rep and set recommendations
- Include warm-up and cool-down suggestions

#### 4.1.4 `analyze_muscle_groups`

**Purpose**: Analyze muscle group coverage and balance

**Input Schema**:

```typescript
{
  exercise_ids: number[];   // List of exercise IDs to analyze
  workout_split?: string;   // 'full-body', 'upper-lower', 'push-pull-legs'
}
```

**Functionality**:

- Analyze muscle group distribution
- Identify imbalances or gaps
- Suggest complementary exercises
- Provide muscle activation percentages

#### 4.1.5 `recommend_progressions`

**Purpose**: Suggest exercise progressions and regressions

**Input Schema**:

```typescript
{
  exercise_id: number;      // Base exercise ID
  direction?: string;       // 'easier', 'harder', 'both'
  equipment?: string[];     // Available equipment for alternatives
}
```

**Functionality**:

- Find easier variations for beginners
- Suggest advanced progressions
- Consider equipment substitutions
- Provide progression pathways

#### 4.1.6 `get_equipment_exercises`

**Purpose**: Find all exercises possible with specific equipment

**Input Schema**:

```typescript
{
  equipment: string[];      // Available equipment list
  muscle_focus?: string[];  // Optional muscle group focus
  exclude_bodyweight?: boolean; // Exclude bodyweight exercises
}
```

**Functionality**:

- List exercises by equipment availability
- Group by muscle categories
- Suggest complete workout possibilities
- Optimize equipment utilization

### 4.2 Utility Tools

#### 4.2.1 `list_categories`

**Purpose**: Get all available exercise categories

**Functionality**:

- Return all exercise categories from wger API
- Include category IDs and names
- Provide category-specific exercise counts

#### 4.2.2 `list_equipment`

**Purpose**: Get all available equipment types

**Functionality**:

- Return equipment list from wger API
- Include equipment IDs and names
- Provide equipment-specific exercise counts

#### 4.2.3 `list_muscles`

**Purpose**: Get all available muscle groups

**Functionality**:

- Return muscle list from wger API
- Include anatomical information
- Provide muscle-specific exercise counts

## 5. Implementation Strategy

### 5.1 API Integration Approach

#### 5.1.1 Endpoint Utilization

- **Primary Data**: `/api/v2/exerciseinfo/` - Complete exercise information
- **Categories**: `/api/v2/exercisecategory/` - Exercise categories
- **Equipment**: `/api/v2/equipment/` - Equipment types
- **Muscles**: `/api/v2/muscle/` - Muscle groups
- **Translations**: `/api/v2/exercise-translation/` - Localized content

#### 5.1.2 Data Processing Strategy

1. **Caching Layer**: Implement intelligent caching for static data
2. **Data Enrichment**: Combine multiple API calls for comprehensive responses
3. **Language Support**: Prioritize English content with fallback support
4. **Error Handling**: Graceful degradation when API endpoints are unavailable

### 5.2 Intelligent Workout Generation

#### 5.2.1 Algorithm Components

1. **Muscle Balance**: Ensure proportional muscle group targeting
2. **Equipment Optimization**: Maximize equipment utilization efficiency
3. **Progressive Overload**: Consider exercise difficulty progression
4. **Time Constraints**: Fit exercises within specified duration
5. **Recovery Patterns**: Avoid overloading same muscle groups

#### 5.2.2 Workout Templates

- **Full Body**: Compound movements targeting multiple muscle groups
- **Upper/Lower Split**: Divided between upper and lower body focus
- **Push/Pull/Legs**: Organized by movement patterns
- **Cardio Integration**: HIIT, steady-state, and circuit training options

### 5.3 Response Format Standardization

#### 5.3.1 Exercise Response Structure

```typescript
interface ExerciseResponse {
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
```

#### 5.3.2 Workout Response Structure

```typescript
interface WorkoutResponse {
  name: string;
  type: string;
  duration_minutes: number;
  exercises: WorkoutExercise[];
  warm_up?: ExerciseResponse[];
  cool_down?: ExerciseResponse[];
  notes: string[];
  muscle_coverage: Record<string, number>;
}

interface WorkoutExercise {
  exercise: ExerciseResponse;
  sets?: number;
  reps?: string; // "8-12", "30 seconds", etc.
  rest_seconds?: number;
  weight_guidance?: string;
  notes?: string;
}
```

## 6. Configuration and Environment

### 6.1 Environment Variables

- `WGER_API_BASE_URL`: Base URL for wger API (default: https://wger.de/api/v2/)
- `DEFAULT_LANGUAGE`: Default language for exercise content (default: 'en')
- `CACHE_TTL_SECONDS`: Cache time-to-live for static data (default: 3600)
- `MAX_API_REQUESTS_PER_MINUTE`: Rate limiting (default: 60)
- `DEFAULT_EXERCISE_LIMIT`: Default number of exercises in searches (default: 10)

### 6.2 Server Configuration

```typescript
// config.ts additions
const swoleConfig = {
  WGER_API_BASE_URL: z.string().url().default("https://wger.de/api/v2/"),
  DEFAULT_LANGUAGE: z.string().default("en"),
  CACHE_TTL_SECONDS: z.number().default(3600),
  MAX_API_REQUESTS_PER_MINUTE: z.number().default(60),
  DEFAULT_EXERCISE_LIMIT: z.number().min(1).max(100).default(10),
};
```

## 7. Error Handling and Resilience

### 7.1 API Error Management

- **Network Failures**: Graceful retry with exponential backoff
- **Rate Limiting**: Respect API limits with queue management
- **Data Validation**: Ensure response data integrity
- **Fallback Mechanisms**: Cached data when API is unavailable

### 7.2 User Experience

- **Clear Error Messages**: Actionable feedback for users
- **Partial Results**: Return available data even with partial failures
- **Alternative Suggestions**: Provide alternatives when exact matches fail
- **Progress Indicators**: Show workout generation progress

## 8. Testing Strategy

### 8.1 Unit Testing

- Test individual tool functions
- Mock wger API responses
- Validate data transformation logic
- Test error handling scenarios

### 8.2 Integration Testing

- End-to-end API integration
- Workout generation quality assessment
- Performance benchmarking
- Cache efficiency validation

### 8.3 User Acceptance Testing

- Realistic workout scenarios
- Exercise recommendation accuracy
- Response time requirements
- Content quality evaluation

## 9. Performance Requirements

### 9.1 Response Time Targets

- **Exercise Search**: < 2 seconds
- **Exercise Details**: < 1 second
- **Workout Generation**: < 5 seconds
- **Simple Queries**: < 500ms

### 9.2 Scalability Considerations

- Implement request caching
- Optimize API call batching
- Use connection pooling
- Monitor memory usage for large datasets

## 10. Future Enhancements

### 10.1 Phase 2 Features

- **Nutrition Integration**: wger nutrition data integration
- **Workout Tracking**: Progress monitoring capabilities
- **Community Features**: User-generated workout sharing
- **Advanced Analytics**: Performance trend analysis

### 10.2 Phase 3 Considerations

- **AI-Powered Recommendations**: Machine learning for personalization
- **Injury Prevention**: Exercise contraindication analysis
- **Virtual Coaching**: Form guidance and technique tips
- **Integration Ecosystem**: Connect with fitness wearables and apps

## 11. Success Metrics

### 11.1 Technical Metrics

- API response time < 95th percentile targets
- Error rate < 1% for all operations
- Cache hit rate > 80% for static data
- 99.9% uptime availability

### 11.2 Usage Metrics

- Number of successful workout generations
- Exercise recommendation accuracy feedback
- User session duration and engagement
- Tool utilization distribution

## 12. Dependencies and Risks

### 12.1 External Dependencies

- **wger.de API**: Service availability and stability
- **Network Connectivity**: Internet access requirements
- **Data Quality**: Exercise data accuracy and completeness

### 12.2 Risk Mitigation

- **API Changes**: Monitor wger API updates and version changes
- **Rate Limiting**: Implement respectful usage patterns
- **Data Validation**: Robust error checking and sanitization
- **Fallback Options**: Cache critical data for offline capability

## 13. Conclusion

The Swole MCP Server will provide comprehensive fitness capabilities through intelligent integration with the wger.de API. By focusing on practical, user-centric tools for exercise discovery, workout generation, and fitness planning, the server will serve as a valuable component in the MCP ecosystem for fitness and health applications.

The modular design allows for incremental implementation, starting with core exercise search and building toward sophisticated workout generation capabilities. The emphasis on data quality, performance, and user experience ensures the server will meet the diverse needs of fitness-focused AI assistants and applications.
